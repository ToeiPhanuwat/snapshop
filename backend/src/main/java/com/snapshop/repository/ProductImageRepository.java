package com.snapshop.repository;

import com.snapshop.dto.request.ConfirmImageReviewRequest;
import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.enums.ImageFormat;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Which items have an uploaded picture, their own or that of another item. The picture files themselves live on disk.
 * <p>
 * Changes are made one at a time, each seeing what the one before it saved. A confirmation compares what the admin saw
 * with what is stored, which means nothing when an upload or a move is saved in between.
 */
@Repository
public class ProductImageRepository {

	/** Other items that show the picture uploaded for this one: current ones that the feed gave no picture. */
	private static final String SHARED_COUNT = """
			(SELECT count(*) FROM product_image b
			 JOIN marketplace_product q ON q.item_id = b.item_id AND q.active_flag = 'Y' AND q.image_url IS NULL
			 WHERE b.source_item_id = %s) AS shared_count""";

	/** An item can take a picture while it has a current row; the link of its uploaded picture comes from the view. */
	private static final String TARGET = """
			SELECT p.item_id, p.name_prefix, p.name_core, p.shop_name, t.type_name, p.image_url, u.url AS uploaded_url,
			       %s
			FROM marketplace_product p
			JOIN product_type t ON t.product_type_id = p.product_type_id
			LEFT JOIN uploaded_image u ON u.item_id = p.item_id
			WHERE p.active_flag = 'Y'""".formatted(SHARED_COUNT.formatted("p.item_id"));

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

	private static final long PICTURE_LOCK_KEY = 7_400_003L;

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
		return jdbc.sql("SELECT i.*, %s FROM (%s) i ORDER BY i.item_id"
						.formatted(SHARED_COUNT.formatted("i.item_id"), UPLOADED))
				.query((rs, i) -> new UploadedPictureRow(group(rs), file(rs), rs.getString("url"),
						rs.getString("shop_name"), rs.getInt("shared_count")))
				.list();
	}

	/** The items that need a picture, by item id. */
	public List<ImageReviewItemRow> findReviewItems() {
		return jdbc.sql("""
				SELECT p.product_type_id, p.rule_type_id, t.product_type_code, t.type_name, r.type_name AS rule_type_name,
				       p.item_id, p.name_prefix, p.name_core, p.shop_name, p.price,
				       coalesce(p.affiliate_url, p.product_url) AS link, p.image_url,
				       u.url AS recorded_url
				FROM marketplace_product p
				JOIN product_type t ON t.product_type_id = p.product_type_id
				LEFT JOIN product_type r ON r.product_type_id = p.rule_type_id
				LEFT JOIN uploaded_image u ON u.item_id = p.item_id
				WHERE %s
				ORDER BY p.item_id""".formatted(NEEDS_PICTURE))
				.query((rs, i) -> new ImageReviewItemRow(group(rs), rs.getString("product_type_code"),
						rs.getString("type_name"), rs.getString("rule_type_name"), rs.getLong("item_id"),
						rs.getString("name_prefix"), rs.getString("name_core"), rs.getString("shop_name"),
						rs.getBigDecimal("price"), rs.getString("link"), rs.getString("image_url"),
						rs.getString("recorded_url")))
				.list();
	}

	/** The item's own file; empty when it has none, also when it uses the picture of another item. */
	public Optional<PictureFile> findFile(long itemId) {
		return jdbc.sql("SELECT item_id, version, format FROM product_image WHERE item_id = :itemId AND format IS NOT NULL")
				.param("itemId", itemId).query((rs, i) -> file(rs)).optional();
	}

	/** The version that the item's next upload gets. No version is given twice, so a link never changes its picture. */
	public int nextVersion(long itemId) {
		return jdbc.sql("SELECT coalesce(max(version), 0) + 1 FROM product_image WHERE item_id = :itemId")
				.param("itemId", itemId).query(Integer.class).single();
	}

	/**
	 * Records the item's own picture in place of the one it had. Nobody confirmed the new picture for the items that
	 * used the old one, so in the same statement they are left without.
	 */
	@Transactional
	public void save(PictureFile file, int byteSize) {
		lockForThisTransaction();
		jdbc.sql("""
				WITH freed AS (
				    UPDATE product_image SET source_item_id = NULL, updated_at = now() WHERE source_item_id = :itemId
				)
				INSERT INTO product_image (item_id, version, format, byte_size)
				VALUES (:itemId, :version, :format, :byteSize)
				ON CONFLICT (item_id) DO UPDATE SET version = EXCLUDED.version, format = EXCLUDED.format,
				       byte_size = EXCLUDED.byte_size, source_item_id = NULL, updated_at = now()""")
				.param("itemId", file.itemId()).param("version", file.version()).param("format", file.format().name())
				.param("byteSize", byteSize).update();
	}

	/** Leaves the item without the picture of another item; one uploaded for the item itself stays. */
	@Transactional
	public void stopSharing(long itemId) {
		lockForThisTransaction();
		jdbc.sql("""
				UPDATE product_image SET source_item_id = NULL, updated_at = now()
				WHERE item_id = :itemId AND source_item_id IS NOT NULL""")
				.param("itemId", itemId).update();
	}

	/**
	 * Lets the items use the picture that was uploaded for another one, instead of any they have; items that used a
	 * picture given up here are left without. One statement for all or none.
	 *
	 * @return false when nothing was done: the picture is not in that version any more, or not every item needs a
	 *         picture, is in the picture's name group and rule group, and still has the picture the admin saw. One that
	 *         uses the wanted picture already is fine, so the same request can be sent twice.
	 */
	@Transactional
	public boolean share(long pictureItemId, int version, List<ConfirmImageReviewRequest.Item> items) {
		lockForThisTransaction();
		return jdbc.sql("""
				WITH picture AS (
				    SELECT * FROM (%s) uploaded WHERE item_id = :pictureItemId AND version = :version
				), members AS (
				    SELECT p.item_id, s.item_id AS source_item_id
				    FROM unnest(:itemIds::bigint[], :recordedUrls::text[]) AS seen (item_id, url)
				    JOIN marketplace_product p ON p.item_id = seen.item_id
				    JOIN picture s ON s.product_type_id = p.product_type_id
				                  AND s.rule_type_id IS NOT DISTINCT FROM p.rule_type_id AND s.item_id <> p.item_id
				    LEFT JOIN uploaded_image u ON u.item_id = p.item_id
				    WHERE %s AND (u.url IS NOT DISTINCT FROM seen.url OR u.url = s.url)
				), confirmed AS (
				    SELECT DISTINCT * FROM members WHERE (SELECT count(*) FROM members) = :count
				), freed AS (
				    UPDATE product_image SET source_item_id = NULL, updated_at = now()
				    WHERE source_item_id IN (SELECT item_id FROM confirmed)
				      AND item_id NOT IN (SELECT item_id FROM confirmed)
				)
				INSERT INTO product_image (item_id, source_item_id) SELECT item_id, source_item_id FROM confirmed
				ON CONFLICT (item_id) DO UPDATE SET source_item_id = EXCLUDED.source_item_id, format = NULL,
				       byte_size = NULL, updated_at = now()""".formatted(UPLOADED, NEEDS_PICTURE))
				.param("pictureItemId", pictureItemId).param("version", version)
				.param("itemIds", items.stream().map(ConfirmImageReviewRequest.Item::itemId).toArray(Long[]::new))
				.param("recordedUrls",
						items.stream().map(ConfirmImageReviewRequest.Item::recordedImageUrl).toArray(String[]::new))
				.param("count", items.size()).update() > 0;
	}

	/** Its own statement, so that the next one sees what was saved while this one waited. */
	private void lockForThisTransaction() {
		jdbc.sql("SELECT pg_advisory_xact_lock(?)").param(PICTURE_LOCK_KEY).query().singleRow();
	}

	private static ImageGroupKey group(ResultSet rs) throws SQLException {
		return new ImageGroupKey(rs.getLong("product_type_id"), rs.getObject("rule_type_id", Long.class));
	}

	private static PictureFile file(ResultSet rs) throws SQLException {
		return new PictureFile(rs.getLong("item_id"), rs.getInt("version"), ImageFormat.valueOf(rs.getString("format")));
	}

	private static ProductImageTargetRow target(ResultSet rs, int i) throws SQLException {
		return new ProductImageTargetRow(rs.getLong("item_id"),
				rs.getString("name_prefix"), rs.getString("name_core"), rs.getString("shop_name"),
				rs.getString("type_name"), rs.getString("image_url"), rs.getString("uploaded_url"),
				rs.getInt("shared_count"));
	}

}
