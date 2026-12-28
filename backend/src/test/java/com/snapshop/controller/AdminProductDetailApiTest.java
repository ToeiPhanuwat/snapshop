package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Everything stored about one item. What a price from the feed changes is in {@link AdminFeedControllerTest}. */
@IntegrationTest
class AdminProductDetailApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void emptyDatabase() {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
	}

	@Test
	void showsEverythingStoredAboutAnItem() throws Exception {
		importFile(1, serum("100", "1.2พัน", "7.5%", "฿7.50"));
		jdbc.sql("""
				UPDATE marketplace_product SET shop_type = 'MALL', image_url = 'https://cf/one', list_price = 250,
				       stock = 42, item_rating = 4.94, shop_rating = 4.5, feed_synced_at = '2026-12-01T05:00:00Z',
				       feed_need = NULL, created_at = '2026-12-01T03:00:00Z'""").update();

		detail(1).andExpect(status().isOk())
				.andExpect(jsonPath("$.product.itemId").value(1))
				.andExpect(jsonPath("$.product.displayName").value("promo Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$.product.shopType").value("MALL"))
				.andExpect(jsonPath("$.product.price").value(100.0))
				.andExpect(jsonPath("$.product.status").value("OK"))
				.andExpect(jsonPath("$.product.onUserSite").value(true))
				.andExpect(jsonPath("$.product.imageUrl").value("https://cf/one"))
				.andExpect(content().json("""
						{"sales": {"soldText": "1.2พัน", "commissionRate": 7.5, "commissionAmount": 7.5,
						 "fileImportedAt": "2026-12-01T03:00:00Z"}}"""))
				.andExpect(content().json("""
						{"shop": {"shopId": 77, "productUrl": "https://shopee.co.th/product/77/1",
						 "affiliateUrl": "https://s.shopee.co.th/a1"}}"""))
				.andExpect(content().json("""
						{"feed": {"syncedAt": "2026-12-01T05:00:00Z", "need": null, "missedInFileOf": null, "listPrice": 250.0,
						 "stock": 42, "itemRating": 4.94, "shopRating": 4.5}}"""))
				.andExpect(jsonPath("$.priceSince").value("2026-12-01T03:00:00Z"))
				.andExpect(jsonPath("$.priceUntil").value(nullValue()))
				.andExpect(jsonPath("$.priceHistory").isEmpty());
	}

	@Test
	void namesTheGroupsOfTheItemAndTheOneTheSiteShowsItUnder() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00").item(2, "50", "E002", "Cream"));

		detail(1)
				.andExpect(jsonPath("$.groups.keywordName").value("Dr. PONG"))
				.andExpect(jsonPath("$.groups.nameGroup.code").value(code("Serum")))
				.andExpect(jsonPath("$.groups.nameGroup.name").value("Serum"))
				.andExpect(jsonPath("$.groups.ruleGroup.code").value(code("Serum rule")))
				.andExpect(jsonPath("$.groups.ruleGroup.name").value("Serum rule"))
				.andExpect(jsonPath("$.groups.shownUnder.code").value(code("Serum")));
		detail(2)
				.andExpect(jsonPath("$.groups.ruleGroup").value(nullValue()))
				.andExpect(jsonPath("$.groups.shownUnder.name").value("Cream"));

		jdbc.sql("""
				UPDATE product_type SET merged_into_type_id =
				       (SELECT product_type_id FROM product_type WHERE type_name = 'Serum rule')
				WHERE type_name = 'Serum'""").update();
		detail(1)
				.andExpect(jsonPath("$.groups.nameGroup.name").value("Serum"))
				.andExpect(jsonPath("$.groups.shownUnder.code").value(code("Serum rule")))
				.andExpect(jsonPath("$.groups.shownUnder.name").value("Serum rule"));
	}

	@Test
	void anImportAtTheSamePriceIsTheLatestButTheSalesStayThoseOfTheFileThatBroughtThePrice() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00"));
		importFile(2, serum("100", "99", "9%", "฿9.00"));

		detail(1)
				.andExpect(jsonPath("$.sales.soldText").value("10"))
				.andExpect(jsonPath("$.sales.commissionRate").value(5.0))
				.andExpect(jsonPath("$.sales.fileImportedAt").value("2026-12-01T03:00:00Z"))
				.andExpect(content().json("""
						{"imports": {"latest": {"importedAt": "2026-12-02T03:00:00Z", "fileName": "day2.csv"}}}"""))
				.andExpect(content().json("""
						{"imports": {"first": {"importedAt": "2026-12-01T03:00:00Z", "fileName": "day1.csv"}}}"""))
				.andExpect(jsonPath("$.priceHistory").isEmpty());
	}

	@Test
	void formerPricesComeNewestFirstAndTheSalesAreThoseOfTheNewPrice() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00"));
		importFile(2, serum("130", "20", "6%", "฿7.80"));
		importFile(3, serum("120", "30", "7%", "฿8.40"));

		detail(1)
				.andExpect(jsonPath("$.product.price").value(120.0))
				.andExpect(jsonPath("$.sales.soldText").value("30"))
				.andExpect(jsonPath("$.sales.fileImportedAt").value("2026-12-03T03:00:00Z"))
				.andExpect(jsonPath("$.imports.latest.fileName").value("day3.csv"))
				.andExpect(jsonPath("$.imports.first.fileName").value("day1.csv"))
				.andExpect(jsonPath("$.priceHistory.length()").value(2))
				.andExpect(jsonPath("$.priceHistory[0].price").value(130.0))
				.andExpect(jsonPath("$.priceHistory[1].price").value(100.0));
	}

	@Test
	void anItemOffSaleIsShownWithTheTimeItsPriceEnded() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00"));
		mvc.perform(post("/api/admin/products/{itemId}/deactivate", 1).with(ADMIN)).andExpect(status().isNoContent());
		jdbc.sql("UPDATE marketplace_product SET deactivated_at = '2026-12-05T03:00:00Z' WHERE item_id = 1").update();

		detail(1).andExpect(status().isOk())
				.andExpect(jsonPath("$.product.status").value("DISCONTINUED"))
				.andExpect(jsonPath("$.product.onUserSite").value(false))
				.andExpect(jsonPath("$.priceUntil").value("2026-12-05T03:00:00Z"))
				.andExpect(jsonPath("$.priceHistory").isEmpty());
	}

	@Test
	void anUnknownItemIsNotFoundAndTheDetailsNeedLogin() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00"));

		detail(999).andExpect(status().isNotFound()).andExpect(jsonPath("$.detail").value("ไม่พบสินค้า 999"));
		mvc.perform(get("/api/admin/products/{itemId}", 1)).andExpect(status().isUnauthorized());
	}

	@Test
	void theUserSiteNeverGetsTheCommission() throws Exception {
		importFile(1, serum("100", "10", "5%", "฿5.00"));

		mvc.perform(get("/api/products/{itemId}", 1)).andExpect(status().isOk())
				.andExpect(jsonPath("$.product.price").value(100.0))
				.andExpect(content().string(not(containsString("commission"))));
	}

	private static TestCsv serum(String price, String sold, String rate, String commission) {
		return csv().line("1,promo,Dr.PONG Serum 15ml," + price + "," + sold + ",Shop A," + rate + "," + commission
				+ ",https://shopee.co.th/product/77/1,https://s.shopee.co.th/a1,E001,Serum,R001,Serum rule")
				.line("8,,Dr.PONG Serum 16ml,90,1,Shop B,5%,฿4.50,https://shopee.co.th/product/78/8,"
						+ "https://s.shopee.co.th/a8,E001,Serum,R001,Serum rule");
	}

	/** Imports the file as the one of that day of December 2026, at 03:00 UTC. */
	private void importFile(int day, TestCsv file) throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(file.file()).with(ADMIN))
				.andExpect(status().isOk());
		jdbc.sql("""
				UPDATE import_batch SET imported_at = make_timestamptz(2026, 12, :day, 3, 0, 0, 'UTC'),
				       source_files = 'day' || :day || '.csv'
				WHERE batch_id = (SELECT max(batch_id) FROM import_batch)""").param("day", day).update();
	}

	private ResultActions detail(long itemId) throws Exception {
		return mvc.perform(get("/api/admin/products/{itemId}", itemId).with(ADMIN));
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
	}

}
