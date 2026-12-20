package com.snapshop.repository;

import com.snapshop.dto.request.AddKeywordRequest;
import com.snapshop.dto.response.CategoryResponse;
import com.snapshop.dto.response.KeywordResponse;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Shop categories and the search keywords under them. A keyword's code is what {@code category_code} holds. */
@Repository
public class KeywordRepository {

	private static final String CATEGORIES = """
			SELECT c.shop_category_code, c.shop_category_name, k.keyword_code, k.display_name
			FROM shop_category c %s JOIN search_keyword k ON k.shop_category_code = c.shop_category_code %s
			ORDER BY c.sort_order, k.display_name""";

	private final JdbcClient jdbc;

	public KeywordRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Every category, also those without a keyword yet. */
	public List<CategoryResponse> findAll() {
		return categories(CATEGORIES.formatted("LEFT", ""));
	}

	/** Only what a shopper can find items under. */
	public List<CategoryResponse> findWithVisibleItems() {
		return categories(CATEGORIES.formatted("",
				"WHERE EXISTS (SELECT 1 FROM public_product p WHERE p.category_code = k.keyword_code)"));
	}

	public boolean categoryExists(String code) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM shop_category WHERE shop_category_code = :code)")
				.param("code", code).query(Boolean.class).single();
	}

	public boolean exists(String code) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM search_keyword WHERE keyword_code = :code)")
				.param("code", code).query(Boolean.class).single();
	}

	/** @return false when the code is taken; nothing is changed then */
	public boolean add(AddKeywordRequest keyword) {
		return jdbc.sql("""
				INSERT INTO search_keyword (keyword_code, display_name, shop_category_code)
				VALUES (:code, :name, :category) ON CONFLICT DO NOTHING""")
				.param("code", keyword.code()).param("name", keyword.name().strip())
				.param("category", keyword.categoryCode()).update() == 1;
	}

	/** Name of the keyword that holds each item now, for the items held by a keyword other than this one. */
	public Map<Long, String> findOtherOwners(String keyword, Collection<Long> itemIds) {
		return jdbc.sql("""
				SELECT p.item_id, k.display_name
				FROM marketplace_product p
				JOIN product_type t ON t.product_type_id = p.product_type_id
				JOIN search_keyword k ON k.keyword_code = t.category_code
				WHERE p.active_flag = 'Y' AND t.category_code <> :keyword AND p.item_id IN (:ids)""")
				.param("keyword", keyword).param("ids", itemIds)
				.query((rs, i) -> Map.entry(rs.getLong("item_id"), rs.getString("display_name"))).list().stream()
				.collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
	}

	private List<CategoryResponse> categories(String sql) {
		Map<String, CategoryResponse> byCode = new LinkedHashMap<>();
		jdbc.sql(sql).query(rs -> {
			String code = rs.getString("shop_category_code");
			String name = rs.getString("shop_category_name");
			CategoryResponse category = byCode.computeIfAbsent(code,
					c -> new CategoryResponse(c, name, new ArrayList<>()));
			if (rs.getString("keyword_code") != null) {
				category.keywords().add(new KeywordResponse(rs.getString("keyword_code"), rs.getString("display_name")));
			}
		});
		return List.copyOf(byCode.values());
	}

}
