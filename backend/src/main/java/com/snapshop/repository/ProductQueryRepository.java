package com.snapshop.repository;

import com.snapshop.dto.request.AdminProductSearchRequest;
import com.snapshop.dto.request.AdminTypeSort;
import com.snapshop.dto.request.ProductSearchRequest;
import com.snapshop.dto.request.ProductSort;
import com.snapshop.dto.request.PublicTypeSearchRequest;
import com.snapshop.dto.request.TypeSearchRequest;
import com.snapshop.dto.request.TypeSort;
import com.snapshop.dto.response.AdminProductTypeResponse;
import com.snapshop.dto.response.PageResponse;
import com.snapshop.dto.response.PriceHistoryResponse;
import com.snapshop.dto.response.ProductTypeSummaryResponse;
import com.snapshop.dto.response.TypeImageResponse;
import com.snapshop.enums.AdminProductStatus;
import com.snapshop.enums.AdminTypeStatus;
import com.snapshop.enums.ShopType;
import com.snapshop.enums.TypeKind;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Read-side queries. The user site reads only the view {@code public_product}, which holds the visibility rule.
 * No entity is loaded just to be copied. Products come back as stored ({@link ProductRow}, {@link AdminProductRow});
 * the services turn them into responses.
 */
@Repository
public class ProductQueryRepository {

	private static final String PRODUCT_COLUMNS = """
			item_id, name_prefix, name_core, shop_name, shop_type, price, sold_text, affiliate_url, product_url,
			product_type_code, type_name, shown_image_url AS image_url, list_price, stock, item_rating, shop_rating""";

	/**
	 * Which offer stands for a type: the cheapest one with a picture, else the cheapest. Picture, shop name and link
	 * all come from it, so a click on the picture goes to the shop the picture belongs to.
	 * {@code shown_image_url} is the view's choice per offer: the feed's picture, else the one an admin uploaded.
	 */
	private static final String TYPE_OFFER_ORDER = "(shown_image_url IS NULL), price, item_id";

	/** Visible items with the search keyword and the shop category they are found under. */
	private static final String TYPE_ITEMS = """
			 FROM public_product
			JOIN search_keyword ON keyword_code = category_code
			JOIN shop_category USING (shop_category_code)""";

	private static final String TYPE_KEYS = "product_type_code, type_name, shop_category_name";

	private static final String TYPE_SUMMARY = """
			SELECT %2$s, count(*) AS offer_count, min(price) AS min_price, max(price) AS max_price,
			       (array_agg(shown_image_url ORDER BY %1$s))[1] AS image_url,
			       (array_agg(shop_name ORDER BY %1$s))[1] AS image_shop_name,
			       (array_agg(affiliate_url ORDER BY %1$s))[1] AS affiliate_url,
			       (array_agg(product_url ORDER BY %1$s))[1] AS product_url""".formatted(TYPE_OFFER_ORDER, TYPE_KEYS)
			+ TYPE_ITEMS;

	/** {@link AdminProductStatus} of a listed version. */
	private static final String ADMIN_STATUS = "CASE WHEN p.active_flag = 'Y' THEN p.status ELSE 'DISCONTINUED' END";

	/**
	 * One version per item: the one on sale, or the newest one when the admin marked the item discontinued. Versions
	 * replaced by a new price, or by an import that found the item again, are history.
	 */
	private static final String ADMIN_LISTED = """
			(p.active_flag = 'Y' OR (p.deactivation_reason = 'DISCONTINUED' AND NOT EXISTS (
			    SELECT 1 FROM marketplace_product n WHERE n.item_id = p.item_id AND n.product_id > p.product_id)))""";

	private static final String ADMIN_PRODUCT_TABLES =
			" FROM marketplace_product p JOIN product_type t ON t.product_type_id = p.product_type_id";

	/** The name as the admin reads it (ProductName.raw()). */
	private static final String FULL_NAME = "concat_ws(' ', nullif(p.name_prefix, ''), p.name_core)";

	/** The picture follows the user site's rule: the feed's, else the uploaded one. */
	private static final String ADMIN_PRODUCT = """
			SELECT p.product_id, p.item_id, p.name_prefix, p.name_core, p.shop_name, p.shop_type, p.price,
			       %s AS status, p.last_seen_at, p.affiliate_url, p.product_url, t.product_type_code, t.type_name,
			       coalesce(p.image_url, u.url) AS image_url,
			       EXISTS (SELECT 1 FROM public_product pp WHERE pp.product_id = p.product_id) AS on_user_site
			%s
			LEFT JOIN uploaded_image u ON u.item_id = p.item_id""".formatted(ADMIN_STATUS, ADMIN_PRODUCT_TABLES);

	/** {@link AdminTypeStatus} of a group. */
	private static final String ADMIN_TYPE_STATUS = """
			CASE WHEN t.merged_into_type_id IS NOT NULL THEN 'MERGED'
			     WHEN EXISTS (SELECT 1 FROM public_product pp WHERE pp.display_type_id = t.product_type_id) THEN 'ON_SITE'
			     ELSE 'HIDDEN' END""";

	private static final String ADMIN_TYPE = """
			SELECT t.product_type_code, t.type_name, t.kind, m.product_type_code AS merged_into_code, t.created_at,
			       count(p.product_id) AS active_count,
			       count(p.product_id) FILTER (WHERE p.status = 'OK') AS visible_count,
			       %s AS status
			FROM product_type t
			LEFT JOIN product_type m ON m.product_type_id = t.merged_into_type_id
			LEFT JOIN marketplace_product p ON p.active_flag = 'Y'
			      AND (p.product_type_id = t.product_type_id OR p.rule_type_id = t.product_type_id)"""
			.formatted(ADMIN_TYPE_STATUS);

	/** A name group's items sit in it by {@code product_type_id}, a rule group's by {@code rule_type_id}. */
	private static final String ITEM_IN_GROUP = """
			(t.product_type_code = :typeCode OR p.rule_type_id = (
			    SELECT r.product_type_id FROM product_type r WHERE r.product_type_code = :typeCode))""";

	private final JdbcClient jdbc;

	public ProductQueryRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	// ---- user site ----

	public PageResponse<ProductTypeSummaryResponse> findPublicTypes(PublicTypeSearchRequest r) {
		SqlWhere where = new SqlWhere()
				.ifPresent(r.category(), "shop_category_code = :category", "category")
				.ifPresent(r.keyword(), "keyword_code = :keyword", "keyword")
				.containsText(r.q(), "q", "type_name");
		// minOffers is a validated number, so it goes into the SQL the same way the page size does
		String grouped = where.sql() + " GROUP BY " + TYPE_KEYS + " HAVING count(*) >= " + r.minOffers();
		List<ProductTypeSummaryResponse> items = jdbc.sql(TYPE_SUMMARY + grouped + orderBy(r.sort())
				+ page(r.page(), r.size()))
				.params(where.params()).query(ProductQueryRepository::typeSummary).list();
		long total = count("SELECT count(*) FROM (SELECT 1" + TYPE_ITEMS + grouped + ") types", where);
		return new PageResponse<>(items, r.page(), r.size(), total);
	}

	public Optional<ProductTypeSummaryResponse> findPublicType(String code) {
		return jdbc.sql(TYPE_SUMMARY + " WHERE product_type_code = :code GROUP BY " + TYPE_KEYS)
				.param("code", code).query(ProductQueryRepository::typeSummary).optional();
	}

	public PageResponse<ProductRow> findPublicProducts(ProductSearchRequest r) {
		SqlWhere where = new SqlWhere()
				.ifPresent(r.typeCode(), "product_type_code = :typeCode", "typeCode")
				.ifPresent(r.shopType() == null ? null : r.shopType().name(), "shop_type = :shopType", "shopType")
				.containsText(r.q(), "q", "name_prefix", "name_core", "type_name");
		List<ProductRow> items = jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM public_product" + where.sql()
				+ orderBy(r.sort()) + page(r.page(), r.size()))
				.params(where.params()).query(ProductQueryRepository::product).list();
		long total = count("SELECT count(*) FROM public_product" + where.sql(), where);
		return new PageResponse<>(items, r.page(), r.size(), total);
	}

	public Optional<ProductRow> findPublicProduct(long itemId) {
		return jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM public_product WHERE item_id = :itemId")
				.param("itemId", itemId).query(ProductQueryRepository::product).optional();
	}

	public List<ProductRow> findPublicOffers(String typeCode) {
		return jdbc.sql("SELECT " + PRODUCT_COLUMNS + " FROM public_product WHERE product_type_code = :code"
				+ orderBy(ProductSort.PRICE_ASC))
				.param("code", typeCode).query(ProductQueryRepository::product).list();
	}

	public List<PriceHistoryResponse> findPriceHistory(long itemId) {
		return jdbc.sql("""
				SELECT price, created_at, deactivated_at FROM marketplace_product
				WHERE item_id = :itemId AND active_flag = 'N' AND deactivation_reason = 'PRICE_CHANGED'
				ORDER BY product_id DESC""")
				.param("itemId", itemId)
				.query((rs, i) -> new PriceHistoryResponse(rs.getBigDecimal("price"), instant(rs, "created_at"),
						instant(rs, "deactivated_at")))
				.list();
	}

	// ---- admin ----

	public PageResponse<AdminProductRow> findAdminProducts(AdminProductSearchRequest r) {
		SqlWhere where = adminSearch(r)
				.ifPresent(r.status() == null ? null : r.status().name(), ADMIN_STATUS + " = :status", "status");
		List<AdminProductRow> items = jdbc.sql(ADMIN_PRODUCT + where.sql()
				+ " ORDER BY t.type_name, p.price NULLS LAST, p.item_id" + page(r.page(), r.size()))
				.params(where.params()).query(ProductQueryRepository::adminProduct).list();
		long total = count("SELECT count(*)" + ADMIN_PRODUCT_TABLES + where.sql(), where);
		return new PageResponse<>(items, r.page(), r.size(), total);
	}

	/** How many items the search finds in each status, whatever status it asks for; every status is there. */
	public Map<AdminProductStatus, Long> countAdminProductsByStatus(AdminProductSearchRequest r) {
		return countByStatus(AdminProductStatus.class, ADMIN_STATUS, ADMIN_PRODUCT_TABLES, adminSearch(r));
	}

	/** Everything the admin searches by except the status. */
	private static SqlWhere adminSearch(AdminProductSearchRequest r) {
		return new SqlWhere().always(ADMIN_LISTED)
				.ifPresent(r.itemId(), "p.item_id = :itemId", "itemId")
				.ifPresent(r.typeCode(), ITEM_IN_GROUP, "typeCode")
				.ifPresent(r.shopType() == null ? null : r.shopType().name(), "p.shop_type = :shopType", "shopType")
				.containsText(r.name(), "name", FULL_NAME)
				.containsText(r.shop(), "shop", "p.shop_name");
	}

	public Optional<AdminProductRow> findAdminProduct(long itemId) {
		return jdbc.sql(ADMIN_PRODUCT + " WHERE " + ADMIN_LISTED + " AND p.item_id = :itemId")
				.param("itemId", itemId).query(ProductQueryRepository::adminProduct).optional();
	}

	public PageResponse<AdminProductTypeResponse> findAdminTypes(TypeSearchRequest r) {
		SqlWhere where = adminTypeSearch(r)
				.ifPresent(r.status() == null ? null : r.status().name(), ADMIN_TYPE_STATUS + " = :status", "status");
		List<AdminProductTypeResponse> items = jdbc.sql(ADMIN_TYPE + where.sql()
				+ " GROUP BY t.product_type_id, m.product_type_code" + orderBy(r.sort()) + page(r.page(), r.size()))
				.params(where.params()).query(ProductQueryRepository::adminType).list();
		long total = count("SELECT count(*) FROM product_type t" + where.sql(), where);
		return new PageResponse<>(items, r.page(), r.size(), total);
	}

	/** How many groups the search finds in each status, whatever status it asks for; every status is there. */
	public Map<AdminTypeStatus, Long> countAdminTypesByStatus(TypeSearchRequest r) {
		return countByStatus(AdminTypeStatus.class, ADMIN_TYPE_STATUS, " FROM product_type t", adminTypeSearch(r));
	}

	/** Everything the admin searches groups by except the status. */
	private static SqlWhere adminTypeSearch(TypeSearchRequest r) {
		return new SqlWhere()
				.ifPresent(r.code(), "t.product_type_code = :code", "code")
				.ifPresent(r.kind() == null ? null : r.kind().name(), "t.kind = :kind", "kind")
				.containsText(r.name(), "name", "t.type_name");
	}

	private <E extends Enum<E>> Map<E, Long> countByStatus(Class<E> statuses, String status, String from, SqlWhere where) {
		Map<E, Long> counts = new EnumMap<>(statuses);
		for (E each : statuses.getEnumConstants()) {
			counts.put(each, 0L);
		}
		jdbc.sql("SELECT " + status + " AS status, count(*) AS found" + from + where.sql() + " GROUP BY 1")
				.params(where.params())
				.query(rs -> {
					counts.put(Enum.valueOf(statuses, rs.getString("status")), rs.getLong("found"));
				});
		return counts;
	}

	// ---- mapping ----

	private long count(String sql, SqlWhere where) {
		return jdbc.sql(sql).params(where.params()).query(Long.class).single();
	}

	private static String page(int page, int size) {
		return " LIMIT " + size + " OFFSET " + (long) page * size;
	}

	private static String orderBy(TypeSort sort) {
		return switch (sort) {
			case RECOMMENDED -> " ORDER BY offer_count DESC, type_name, product_type_code";
			case PRICE_ASC -> " ORDER BY min_price, type_name, product_type_code";
			case PRICE_DESC -> " ORDER BY min_price DESC, type_name, product_type_code";
		};
	}

	/** The database itself sorts by character code, capitals first; "unicode" is dictionary order, Thai included. */
	private static String orderBy(AdminTypeSort sort) {
		String name = "t.type_name COLLATE \"unicode\"";
		return " ORDER BY " + switch (sort) {
			case NAME_ASC -> name;
			case NAME_DESC -> name + " DESC";
			case ACTIVE_ASC -> "active_count, " + name;
			case ACTIVE_DESC -> "active_count DESC, " + name;
			case VISIBLE_ASC -> "visible_count, " + name;
			case VISIBLE_DESC -> "visible_count DESC, " + name;
		} + ", t.product_type_code";
	}

	private static String orderBy(ProductSort sort) {
		return switch (sort) {
			case PRICE_ASC -> " ORDER BY price, item_id";
			case PRICE_DESC -> " ORDER BY price DESC, item_id";
			case NAME -> " ORDER BY name_core, item_id";
		};
	}

	/** The one place that decides the link users click. */
	private static String link(ResultSet rs) throws SQLException {
		String affiliate = rs.getString("affiliate_url");
		return affiliate != null ? affiliate : rs.getString("product_url");
	}

	private static ProductTypeSummaryResponse typeSummary(ResultSet rs, int i) throws SQLException {
		return new ProductTypeSummaryResponse(rs.getString("product_type_code"), rs.getString("type_name"),
				rs.getString("shop_category_name"), rs.getInt("offer_count"), rs.getBigDecimal("min_price"), rs.getBigDecimal("max_price"), typeImage(rs),
				link(rs));
	}

	private static TypeImageResponse typeImage(ResultSet rs) throws SQLException {
		String url = rs.getString("image_url");
		return url == null ? null : new TypeImageResponse(url, rs.getString("image_shop_name"));
	}

	private static ProductRow product(ResultSet rs, int i) throws SQLException {
		return new ProductRow(rs.getLong("item_id"), rs.getString("name_prefix"), rs.getString("name_core"),
				rs.getString("shop_name"), ShopType.valueOf(rs.getString("shop_type")), rs.getBigDecimal("price"),
				rs.getString("sold_text"), link(rs), rs.getString("product_type_code"), rs.getString("type_name"),
				rs.getString("image_url"), rs.getBigDecimal("list_price"), rs.getObject("stock", Integer.class),
				rs.getBigDecimal("item_rating"), rs.getBigDecimal("shop_rating"));
	}

	private static AdminProductRow adminProduct(ResultSet rs, int i) throws SQLException {
		return new AdminProductRow(rs.getLong("product_id"), rs.getLong("item_id"),
				rs.getString("name_prefix"), rs.getString("name_core"), rs.getString("shop_name"),
				ShopType.valueOf(rs.getString("shop_type")), rs.getBigDecimal("price"),
				AdminProductStatus.valueOf(rs.getString("status")), rs.getString("product_type_code"),
				rs.getString("type_name"), rs.getBoolean("on_user_site"), instant(rs, "last_seen_at"), link(rs),
				rs.getString("image_url"));
	}

	private static AdminProductTypeResponse adminType(ResultSet rs, int i) throws SQLException {
		return new AdminProductTypeResponse(rs.getString("product_type_code"), rs.getString("type_name"),
				TypeKind.valueOf(rs.getString("kind")), rs.getString("merged_into_code"), rs.getInt("active_count"),
				rs.getInt("visible_count"), AdminTypeStatus.valueOf(rs.getString("status")), instant(rs, "created_at"));
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		java.sql.Timestamp ts = rs.getTimestamp(column);
		return ts == null ? null : ts.toInstant();
	}

}
