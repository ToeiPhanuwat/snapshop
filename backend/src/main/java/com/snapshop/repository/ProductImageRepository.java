package com.snapshop.repository;

import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.dto.response.ProductImageTargetResponse;
import com.snapshop.model.enums.ImageFormat;
import com.snapshop.service.importing.ProductName;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Which items have an uploaded picture, and in what format. The picture files themselves live on disk. */
@Repository
public class ProductImageRepository {

	/** An item can take a picture while it has a current row; the link of its uploaded picture comes from the view. */
	private static final String TARGET = """
			SELECT p.item_id, p.name_prefix, p.name_core, p.shop_name, t.type_name, p.image_url, u.url AS uploaded_url
			FROM marketplace_product p
			JOIN product_type t ON t.product_type_id = p.product_type_id
			LEFT JOIN uploaded_image u ON u.item_id = p.item_id
			WHERE p.active_flag = 'Y'""";

	private final JdbcClient jdbc;

	public ProductImageRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public List<ProductImageTargetResponse> findTargets(Collection<Long> itemIds) {
		return jdbc.sql(TARGET + " AND p.item_id IN (:ids) ORDER BY p.item_id")
				.param("ids", itemIds).query(ProductImageRepository::target).list();
	}

	public Optional<ProductImageTargetResponse> findTarget(long itemId) {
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
	 * Items without a picture, per search keyword (also keywords without items). Items the user site will not show
	 * as they are (a test shop, sold out, gone from the latest file) need no picture and are not counted.
	 */
	public List<MissingImagesResponse> findMissing() {
		return jdbc.sql("""
				SELECT k.keyword_code, k.display_name, count(p.item_id) AS total,
				       coalesce(array_agg(p.item_id::text ORDER BY p.item_id)
				                FILTER (WHERE p.item_id IS NOT NULL AND p.image_url IS NULL AND u.url IS NULL), '{}') AS missing
				FROM search_keyword k
				LEFT JOIN (product_type t JOIN marketplace_product p ON p.product_type_id = t.product_type_id
				           AND p.active_flag = 'Y' AND p.status NOT IN ('TEST', 'OUT_OF_STOCK', 'NOT_IN_LATEST'))
				       ON t.category_code = k.keyword_code
				LEFT JOIN uploaded_image u ON u.item_id = p.item_id
				GROUP BY k.keyword_code, k.display_name ORDER BY k.display_name""")
				.query((rs, i) -> new MissingImagesResponse(rs.getString("keyword_code"), rs.getString("display_name"),
						rs.getInt("total"), List.of((String[]) rs.getArray("missing").getArray())))
				.list();
	}

	public Optional<ImageFormat> findFormat(long itemId) {
		return jdbc.sql("SELECT format FROM product_image WHERE item_id = :itemId")
				.param("itemId", itemId).query((rs, i) -> ImageFormat.valueOf(rs.getString("format"))).optional();
	}

	/** Records the item's picture; a second upload replaces the first and moves its version on. */
	public void save(long itemId, ImageFormat format, int byteSize) {
		jdbc.sql("""
				INSERT INTO product_image (item_id, format, byte_size) VALUES (:itemId, :format, :byteSize)
				ON CONFLICT (item_id) DO UPDATE SET format = EXCLUDED.format, byte_size = EXCLUDED.byte_size,
				       version = product_image.version + 1, updated_at = now()""")
				.param("itemId", itemId).param("format", format.name()).param("byteSize", byteSize).update();
	}

	private static ProductImageTargetResponse target(ResultSet rs, int i) throws SQLException {
		return new ProductImageTargetResponse(rs.getLong("item_id"),
				new ProductName(rs.getString("name_prefix"), rs.getString("name_core")).raw(), rs.getString("shop_name"),
				rs.getString("type_name"), rs.getString("image_url"), rs.getString("uploaded_url"));
	}

}
