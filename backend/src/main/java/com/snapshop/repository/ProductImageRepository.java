package com.snapshop.repository;

import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.enums.ImageFormat;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Which items have an uploaded picture, their own or that of another item. The picture files themselves live on disk. */
@Repository
public class ProductImageRepository {

	/** An item can take a picture while it has a current row; the link of its uploaded picture comes from the view. */
	private static final String TARGET = """
			SELECT p.item_id, p.name_prefix, p.name_core, p.shop_name, t.type_name, p.image_url, u.url AS uploaded_url,
			       (SELECT count(*) FROM product_image b
			        JOIN marketplace_product q ON q.item_id = b.item_id AND q.active_flag = 'Y' AND q.image_url IS NULL
			        WHERE b.source_item_id = p.item_id) AS shared_count
			FROM marketplace_product p
			JOIN product_type t ON t.product_type_id = p.product_type_id
			LEFT JOIN uploaded_image u ON u.item_id = p.item_id
			WHERE p.active_flag = 'Y'""";

	/**
	 * Current items that the user site shows or still can. The others (a test shop, sold out, gone from the latest
	 * file) need no picture.
	 */
	private static final String NEEDS_PICTURE =
			"p.active_flag = 'Y' AND p.status NOT IN ('TEST', 'OUT_OF_STOCK', 'NOT_IN_LATEST')";

	/** Every item with a file of its own, in the group and shop of its newest version, on sale or not. */
	private static final String UPLOADED = """
			SELECT i.item_id, i.version, i.format, u.url, o.shop_name, o.product_type_id, o.rule_type_id
			FROM product_image i
			JOIN uploaded_image u ON u.item_id = i.item_id
			JOIN LATERAL (SELECT m.shop_name, m.product_type_id, m.rule_type_id FROM marketplace_product m
			              WHERE m.item_id = i.item_id ORDER BY m.product_id DESC LIMIT 1) o ON true
			WHERE i.format IS NOT NULL""";

	private final JdbcClient jdbc;

	public ProductImageRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public List<ProductImageTargetRow> findTargets(Collection<Long> itemIds) {
		return jdbc.sql(TARGET + " AND p.item_id IN (:ids) ORDER BY p.item_id")
				.param("ids", itemIds).query(ProductImageRepository::target).list();
	}

	public Optional<ProductImageTargetRow> findTarget(long itemId) {
		return jdbc.sql(TARGET + " AND p.item_id = :itemId")
				.param("itemId", itemId).query(ProductImageRepository::target).optional();
	}

	/** Links of the uploaded pictures among these items, by item id; items without one are left out. */
	public Map<Long, String> findUploadedUrls(Collection<Long> itemIds) {
		if (itemIds.isEmpty()) {
			return Map.of();
		}
		return jdbc.sql("SELECT item_id, url FROM uploaded_image WHERE item_id IN (:ids)")
				.param("ids", itemIds)
				.query((rs, i) -> Map.entry(rs.getLong("item_id"), rs.getString("url"))).list().stream()
				.collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
	}

	/**
	 * Items without a picture, per search keyword (also keywords without items). Items that need none are not counted.
	 */
	public List<MissingImagesResponse> findMissing() {
		return jdbc.sql("""
				SELECT k.keyword_code, k.display_name, count(p.item_id) AS total,
				       coalesce(array_agg(p.item_id::text ORDER BY p.item_id)
				                FILTER (WHERE p.item_id IS NOT NULL AND p.image_url IS NULL AND u.url IS NULL), '{}') AS missing
				FROM search_keyword k
				LEFT JOIN (product_type t JOIN marketplace_product p ON p.product_type_id = t.product_type_id
				           AND %s)
				       ON t.category_code = k.keyword_code
				LEFT JOIN uploaded_image u ON u.item_id = p.item_id
				GROUP BY k.keyword_code, k.display_name ORDER BY k.display_name""".formatted(NEEDS_PICTURE))
				.query((rs, i) -> new MissingImagesResponse(rs.getString("keyword_code"), rs.getString("display_name"),
						rs.getInt("total"), List.of((String[]) rs.getArray("missing").getArray())))
				.list();
	}

	/** Every picture that was uploaded and not replaced by one of another item, by item id. */
	public List<UploadedPictureRow> findUploaded() {
		return jdbc.sql(UPLOADED + " ORDER BY i.item_id")
				.query((rs, i) -> new UploadedPictureRow(group(rs), rs.getLong("item_id"), rs.getInt("version"),
						ImageFormat.valueOf(rs.getString("format")), rs.getString("url"), rs.getString("shop_name")))
				.list();
	}

	/** The items that need a picture, by item id. */
	public List<ImageReviewItemRow> findReviewItems() {
		return jdbc.sql("""
				SELECT p.product_type_id, p.rule_type_id, t.product_type_code, t.type_name, r.type_name AS rule_type_name,
				       p.item_id, p.name_prefix, p.name_core, p.shop_name, p.price,
				       coalesce(p.affiliate_url, p.product_url) AS link, p.image_url,
				       coalesce(i.source_item_id, i.item_id) AS picture_item_id
				FROM marketplace_product p
				JOIN product_type t ON t.product_type_id = p.product_type_id
				LEFT JOIN product_type r ON r.product_type_id = p.rule_type_id
				LEFT JOIN product_image i ON i.item_id = p.item_id
				WHERE %s
				ORDER BY p.item_id""".formatted(NEEDS_PICTURE))
				.query((rs, i) -> new ImageReviewItemRow(group(rs), rs.getString("product_type_code"),
						rs.getString("type_name"), rs.getString("rule_type_name"), rs.getLong("item_id"),
						rs.getString("name_prefix"), rs.getString("name_core"), rs.getString("shop_name"),
						rs.getBigDecimal("price"), rs.getString("link"), rs.getString("image_url"),
						rs.getObject("picture_item_id", Long.class)))
				.list();
	}

	/** The format of the item's own file; empty when it has none, also when it uses the picture of another item. */
	public Optional<ImageFormat> findFormat(long itemId) {
		return jdbc.sql("SELECT format FROM product_image WHERE item_id = :itemId AND format IS NOT NULL")
				.param("itemId", itemId).query((rs, i) -> ImageFormat.valueOf(rs.getString("format"))).optional();
	}

	/**
	 * Records the item's own picture; a second upload replaces the first and moves its version on. Nobody confirmed the
	 * new picture for the items that used the old one, so in the same statement they are left without.
	 */
	public void save(long itemId, ImageFormat format, int byteSize) {
		jdbc.sql("""
				WITH freed AS (
				    UPDATE product_image SET source_item_id = NULL, updated_at = now() WHERE source_item_id = :itemId
				)
				INSERT INTO product_image (item_id, format, byte_size) VALUES (:itemId, :format, :byteSize)
				ON CONFLICT (item_id) DO UPDATE SET format = EXCLUDED.format, byte_size = EXCLUDED.byte_size,
				       source_item_id = NULL, version = product_image.version + 1, updated_at = now()""")
				.param("itemId", itemId).param("format", format.name()).param("byteSize", byteSize).update();
	}

	/**
	 * Lets the items use the picture that was uploaded for another one, instead of any they have; items that used a
	 * picture given up here are left without. One statement for all or none.
	 *
	 * @return false when nothing was done: the picture is not in that version any more, or not every item needs a
	 *         picture and is in the picture's name group and rule group
	 */
	public boolean share(long pictureItemId, int version, Set<Long> itemIds) {
		return jdbc.sql("""
				WITH picture AS (
				    SELECT * FROM (%s) uploaded WHERE item_id = :pictureItemId AND version = :version
				), members AS (
				    SELECT p.item_id, s.item_id AS source_item_id
				    FROM marketplace_product p
				    JOIN picture s ON s.product_type_id = p.product_type_id
				                  AND s.rule_type_id IS NOT DISTINCT FROM p.rule_type_id AND s.item_id <> p.item_id
				    WHERE p.item_id IN (:itemIds) AND %s
				), confirmed AS (
				    SELECT * FROM members WHERE (SELECT count(*) FROM members) = :count
				), freed AS (
				    UPDATE product_image SET source_item_id = NULL, updated_at = now()
				    WHERE source_item_id IN (SELECT item_id FROM confirmed)
				      AND item_id NOT IN (SELECT item_id FROM confirmed)
				)
				INSERT INTO product_image (item_id, source_item_id) SELECT item_id, source_item_id FROM confirmed
				ON CONFLICT (item_id) DO UPDATE SET source_item_id = EXCLUDED.source_item_id, format = NULL,
				       byte_size = NULL, updated_at = now()""".formatted(UPLOADED, NEEDS_PICTURE))
				.param("pictureItemId", pictureItemId).param("version", version)
				.param("itemIds", itemIds).param("count", itemIds.size()).update() > 0;
	}

	private static ImageGroupKey group(ResultSet rs) throws SQLException {
		return new ImageGroupKey(rs.getLong("product_type_id"), rs.getObject("rule_type_id", Long.class));
	}

	private static ProductImageTargetRow target(ResultSet rs, int i) throws SQLException {
		return new ProductImageTargetRow(rs.getLong("item_id"),
				rs.getString("name_prefix"), rs.getString("name_core"), rs.getString("shop_name"),
				rs.getString("type_name"), rs.getString("image_url"), rs.getString("uploaded_url"),
				rs.getInt("shared_count"));
	}

}
