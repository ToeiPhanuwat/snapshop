package com.snapshop.repository;

import com.snapshop.dto.response.AdminProductDetailResponse.Feed;
import com.snapshop.dto.response.AdminProductDetailResponse.Group;
import com.snapshop.dto.response.AdminProductDetailResponse.Groups;
import com.snapshop.dto.response.AdminProductDetailResponse.ImportFile;
import com.snapshop.dto.response.AdminProductDetailResponse.Imports;
import com.snapshop.dto.response.AdminProductDetailResponse.Sales;
import com.snapshop.dto.response.AdminProductDetailResponse.Shop;
import com.snapshop.enums.FeedNeed;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The rest of what is stored about one item, for the admin's page about it. */
@Repository
public class AdminProductDetailRepository {

	/**
	 * {@code sales_file} is the import the sold count and commission are from: that of the newest version an import
	 * made. A version the feed made copies them, and carries the import its predecessor was last seen in.
	 */
	private static final String DETAIL = """
			SELECT p.sold_text, p.commission_rate, p.commission_amount, sales_file.imported_at AS sales_imported_at,
			       p.shop_id, p.product_url, p.affiliate_url,
			       k.display_name AS keyword_name,
			       n.product_type_code AS name_group_code, n.type_name AS name_group_name,
			       r.product_type_code AS rule_group_code, r.type_name AS rule_group_name,
			       d.product_type_code AS shown_group_code, d.type_name AS shown_group_name,
			       p.feed_synced_at, p.feed_need, missed.finished_at AS missed_file_loaded_at,
			       p.list_price, p.stock, p.item_rating, p.shop_rating,
			       latest.imported_at AS latest_imported_at, latest.source_files AS latest_file,
			       first.imported_at AS first_imported_at, first.source_files AS first_file,
			       p.created_at, p.deactivated_at
			FROM marketplace_product p
			JOIN product_type n ON n.product_type_id = p.product_type_id
			JOIN product_type d ON d.product_type_id = coalesce(n.merged_into_type_id, n.product_type_id)
			JOIN search_keyword k ON k.keyword_code = n.category_code
			LEFT JOIN product_type r ON r.product_type_id = p.rule_type_id
			LEFT JOIN feed_file missed ON missed.file_id = p.feed_missed_file_id AND p.feed_need IS NOT NULL
			JOIN import_batch latest ON latest.batch_id = p.last_seen_batch_id
			JOIN import_batch first ON first.batch_id = (
			    SELECT min(v.import_batch_id) FROM marketplace_product v WHERE v.item_id = p.item_id)
			JOIN import_batch sales_file ON sales_file.batch_id = (
			    SELECT max(v.import_batch_id) FROM marketplace_product v
			    WHERE v.item_id = p.item_id AND v.product_id <= p.product_id AND NOT EXISTS (
			        SELECT 1 FROM marketplace_product before WHERE before.item_id = v.item_id
			        AND before.product_id < v.product_id AND before.last_seen_batch_id = v.import_batch_id))
			WHERE p.product_id = :productId""";

	private final JdbcClient jdbc;

	public AdminProductDetailRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** @param productId a stored version */
	public AdminProductDetailRow find(long productId) {
		return jdbc.sql(DETAIL).param("productId", productId).query(AdminProductDetailRepository::detail).single();
	}

	private static AdminProductDetailRow detail(ResultSet rs, int i) throws SQLException {
		return new AdminProductDetailRow(
				new Sales(rs.getString("sold_text"), rs.getBigDecimal("commission_rate"),
						rs.getBigDecimal("commission_amount"), instant(rs, "sales_imported_at")),
				new Shop(rs.getLong("shop_id"), rs.getString("product_url"), rs.getString("affiliate_url")),
				new Groups(rs.getString("keyword_name"), group(rs, "name"), group(rs, "rule"), group(rs, "shown")),
				feed(rs),
				new Imports(importFile(rs, "latest"), importFile(rs, "first")),
				instant(rs, "created_at"), instant(rs, "deactivated_at"));
	}

	private static Group group(ResultSet rs, String which) throws SQLException {
		String code = rs.getString(which + "_group_code");
		return code == null ? null : new Group(code, rs.getString(which + "_group_name"));
	}

	private static Feed feed(ResultSet rs) throws SQLException {
		String need = rs.getString("feed_need");
		return new Feed(instant(rs, "feed_synced_at"), need == null ? null : FeedNeed.valueOf(need),
				instant(rs, "missed_file_loaded_at"), rs.getBigDecimal("list_price"),
				rs.getObject("stock", Integer.class), rs.getBigDecimal("item_rating"),
				rs.getBigDecimal("shop_rating"));
	}

	private static ImportFile importFile(ResultSet rs, String which) throws SQLException {
		return new ImportFile(instant(rs, which + "_imported_at"), rs.getString(which + "_file"));
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		Timestamp at = rs.getTimestamp(column);
		return at == null ? null : at.toInstant();
	}

}
