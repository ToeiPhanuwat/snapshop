package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.contains;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IntegrationTest
class AdminProductApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void importCatalog() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(PublicApiTest.baseCatalog().file()).with(ADMIN))
				.andExpect(status().isOk());
	}

	@Test
	void adminSeesEveryCurrentItemAndCanFilterByStatus() throws Exception {
		mvc.perform(get("/api/admin/products").with(ADMIN))
				.andExpect(jsonPath("$.total").value(5));
		mvc.perform(get("/api/admin/products").param("status", "PRICE_PENDING").with(ADMIN))
				.andExpect(jsonPath("$.items[*].itemId", contains(5)))
				.andExpect(jsonPath("$.items[0].onUserSite").value(false));
	}

	@Test
	void adminProductShowsEveryFieldInItsPlace() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'MALL', image_url = 'https://cf/one' WHERE item_id = 1").update();
		int productId = jdbc.sql("SELECT product_id FROM marketplace_product WHERE item_id = 1").query(Integer.class).single();

		mvc.perform(get("/api/admin/products").param("itemId", "1").with(ADMIN))
				.andExpect(jsonPath("$.total").value(1))
				.andExpect(jsonPath("$.items[0].productId").value(productId))
				.andExpect(jsonPath("$.items[0].itemId").value(1))
				.andExpect(jsonPath("$.items[0].displayName").value("promo Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$.items[0].shopName").value("Shop A"))
				.andExpect(jsonPath("$.items[0].shopType").value("MALL"))
				.andExpect(jsonPath("$.items[0].price").value(100.0))
				.andExpect(jsonPath("$.items[0].status").value("OK"))
				.andExpect(jsonPath("$.items[0].productTypeCode").value(code("Dr.PONG Serum")))
				.andExpect(jsonPath("$.items[0].typeName").value("Dr.PONG Serum"))
				.andExpect(jsonPath("$.items[0].onUserSite").value(true))
				.andExpect(jsonPath("$.items[0].lastSeenAt").isNotEmpty())
				.andExpect(jsonPath("$.items[0].link").value("https://s.shopee.co.th/a1"))
				.andExpect(jsonPath("$.items[0].imageUrl").value("https://cf/one"));
	}

	@Test
	void adminSeesSingleItemGroupsMarkedOnSite() throws Exception {
		mvc.perform(get("/api/admin/product-types").param("q", "cream").with(ADMIN))
				.andExpect(jsonPath("$.items[0].name").value("Cream"))
				.andExpect(jsonPath("$.items[0].activeCount").value(1))
				.andExpect(jsonPath("$.items[0].visibleCount").value(1))
				.andExpect(jsonPath("$.items[0].onUserSite").value(true));
	}

	@Test
	void resolvingConflictReviewPutsNewShopOnUserSite() throws Exception {
		// file group X001 mixes Serum item 1 and Cream item 3: new item 7 joins one of them and needs review
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv()
				.item(1, "promo Dr.PONG Serum 15ml", "100", "Shop A", "X001", "Dr.PONG Serum")
				.item(2, "Dr.PONG Serum 16ml", "120", "Shop B", "E001", "Dr.PONG Serum")
				.item(3, "50", "X001", "Cream")
				.item(7, "Dr.PONG Serum 30ml", "150", "Shop G", "X001", "Dr.PONG Serum")
				.file()).with(ADMIN));
		mvc.perform(get("/api/admin/products").param("status", "REVIEW").with(ADMIN))
				.andExpect(jsonPath("$.items[*].itemId", contains(7)));

		mvc.perform(post("/api/admin/products/{itemId}/resolve", 7).with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("OK"))
				.andExpect(jsonPath("$.onUserSite").value(true));
		mvc.perform(get("/api/product-types/{code}", code("Dr.PONG Serum")))
				.andExpect(jsonPath("$.offerCount").value(3));
	}

	@Test
	void resolvingIsRefusedWhenNotInReview() throws Exception {
		mvc.perform(post("/api/admin/products/{itemId}/resolve", 1).with(ADMIN)).andExpect(status().isConflict());
		mvc.perform(post("/api/admin/products/{itemId}/resolve", 5).with(ADMIN)).andExpect(status().isConflict());
	}

	@Test
	void movingItemToAnotherGroupMovesItsWholeHistory() throws Exception {
		mvc.perform(json(post("/api/admin/products/{itemId}/move", 3), "{\"productTypeCode\":\"" + code("Dr.PONG Serum") + "\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productTypeCode").value(code("Dr.PONG Serum")));

		mvc.perform(get("/api/product-types/{code}", code("Dr.PONG Serum")))
				.andExpect(jsonPath("$.offerCount").value(3));
	}

	@Test
	void movingToUnknownGroupIsNotFoundAndBlankCodeIsBadRequest() throws Exception {
		mvc.perform(json(post("/api/admin/products/{itemId}/move", 3), "{\"productTypeCode\":\"PT999999\"}"))
				.andExpect(status().isNotFound());
		mvc.perform(json(post("/api/admin/products/{itemId}/move", 3), "{\"productTypeCode\":\"\"}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void eachSearchFieldLooksOnlyInItsOwnColumn() throws Exception {
		// "promo" is the name's prefix, "Dr.PONG Serum 15ml" its core: the search reads the name as it is shown
		found(get("/api/admin/products").param("name", "PROMO dr.pong"), 1);
		found(get("/api/admin/products").param("name", "Shop A"));
		found(get("/api/admin/products").param("shop", "shop a"), 1);
		found(get("/api/admin/products").param("itemId", "3"), 3);
		found(get("/api/admin/products").param("typeCode", " " + code("Dr.PONG Serum").toLowerCase() + " "), 1, 2);
		found(get("/api/admin/products").param("typeCode", "PT0"));
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'MALL' WHERE item_id = 2").update();
		found(get("/api/admin/products").param("shopType", "MALL"), 2);
	}

	@Test
	void searchFieldsTogetherMustAllMatchAndEmptyOnesDoNotCount() throws Exception {
		found(get("/api/admin/products").param("name", "serum").param("shop", "Shop B"), 2);
		found(get("/api/admin/products").param("name", "serum").param("itemId", "3"));
		found(get("/api/admin/products").param("name", "").param("shop", " ").param("itemId", "").param("typeCode", "")
				.param("shopType", "").param("status", ""), 3, 1, 2, 4, 5);
		found(get("/api/admin/products").param("name", "%"));
		found(get("/api/admin/products").param("shop", "_"));
	}

	@Test
	void countsEveryStatusOfTheItemsTheSearchFinds() throws Exception {
		discontinue(2);
		mvc.perform(get("/api/admin/products/status-counts").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(content().json("""
						{"OK": 3, "NOT_IN_LATEST": 0, "TEST": 0, "OUT_OF_STOCK": 0, "REVIEW": 0, "PRICE_PENDING": 1,
						 "DISCONTINUED": 1}""", JsonCompareMode.STRICT));
		// the counts are what each status would find, so the chosen status itself does not narrow them
		mvc.perform(get("/api/admin/products/status-counts").param("name", "serum").param("status", "OK").with(ADMIN))
				.andExpect(jsonPath("$.OK").value(1))
				.andExpect(jsonPath("$.PRICE_PENDING").value(0))
				.andExpect(jsonPath("$.DISCONTINUED").value(1));
	}

	@Test
	void discontinuedItemLeavesTheUserSiteButStaysInTheAdminList() throws Exception {
		discontinue(2);

		mvc.perform(get("/api/products/{itemId}", 2)).andExpect(status().isNotFound());
		mvc.perform(get("/api/product-types")).andExpect(jsonPath("$.total").value(3))
				.andExpect(jsonPath("$.items[*].offerCount", everyItem(is(1))));
		mvc.perform(get("/api/admin/products").with(ADMIN)).andExpect(jsonPath("$.total").value(5));
		found(get("/api/admin/products").param("status", "DISCONTINUED"), 2);
		found(get("/api/admin/products").param("status", "OK"), 3, 1, 4);
		mvc.perform(post("/api/admin/products/{itemId}/deactivate", 2).with(ADMIN)).andExpect(status().isNotFound());
	}

	@Test
	void oldPricesAreNotListed() throws Exception {
		importAgain(PublicApiTest.baseCatalog(), "130");
		mvc.perform(get("/api/admin/products").param("itemId", "2").with(ADMIN))
				.andExpect(jsonPath("$.total").value(1))
				.andExpect(jsonPath("$.items[0].price").value(130.0));
	}

	@Test
	void reactivatedItemIsSoldAgainAtItsOldPrice() throws Exception {
		discontinue(2);

		mvc.perform(post("/api/admin/products/{itemId}/reactivate", 2).with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("OK"))
				.andExpect(jsonPath("$.price").value(120.0))
				.andExpect(jsonPath("$.onUserSite").value(true));
		mvc.perform(get("/api/products/{itemId}", 2)).andExpect(status().isOk());
	}

	@ParameterizedTest
	@CsvSource({
			// an item the admin puts back on sale does not wait for review
			"3, REVIEW, OK", "5, REVIEW, PRICE_PENDING",
			// the switch says nothing about these, so they stay as they were
			"3, NOT_IN_LATEST, NOT_IN_LATEST", "3, OUT_OF_STOCK, OUT_OF_STOCK", "3, TEST, TEST",
			"5, PRICE_PENDING, PRICE_PENDING" })
	void reactivatedItemTakesUpTheStatusItHad(long itemId, String before, String after) throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = ? WHERE item_id = ?").params(before, itemId).update();
		discontinue(itemId);

		mvc.perform(post("/api/admin/products/{itemId}/reactivate", itemId).with(ADMIN))
				.andExpect(status().isOk()).andExpect(jsonPath("$.status").value(after));
	}

	@Test
	void reactivatingChangesNothingForAnItemOnSaleAndNeedsAKnownItem() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = 'REVIEW' WHERE item_id = 3").update();
		mvc.perform(post("/api/admin/products/{itemId}/reactivate", 3).with(ADMIN))
				.andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REVIEW"));
		mvc.perform(post("/api/admin/products/{itemId}/reactivate", 999).with(ADMIN)).andExpect(status().isNotFound());
	}

	@Test
	void discontinuedItemFoundByTheNextImportIsSoldAgainAsANewRow() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = 'REVIEW' WHERE item_id = 2").update();
		discontinue(2);

		importAgain(PublicApiTest.baseCatalog(), "130");

		mvc.perform(get("/api/admin/products").param("itemId", "2").with(ADMIN))
				.andExpect(jsonPath("$.total").value(1))
				.andExpect(jsonPath("$.items[0].status").value("OK"))
				.andExpect(jsonPath("$.items[0].price").value(130.0));
		mvc.perform(get("/api/admin/products/status-counts").with(ADMIN)).andExpect(jsonPath("$.DISCONTINUED").value(0));
		mvc.perform(get("/api/products/{itemId}", 2)).andExpect(jsonPath("$.product.price").value(130.0));

		// closing the new row lists the item once, and opening it takes the new row, not the one closed before
		discontinue(2);
		found(get("/api/admin/products").param("itemId", "2"), 2);
		mvc.perform(post("/api/admin/products/{itemId}/reactivate", 2).with(ADMIN))
				.andExpect(jsonPath("$.price").value(130.0));
	}

	@Test
	void adminEndpointsNeedLogin() throws Exception {
		mvc.perform(get("/api/admin/products")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/products/{itemId}/deactivate", 2)).andExpect(status().isUnauthorized());
	}

	private void discontinue(long itemId) throws Exception {
		mvc.perform(post("/api/admin/products/{itemId}/deactivate", itemId).with(ADMIN)).andExpect(status().isNoContent());
	}

	/** Imports the catalog again, with item 2 at another price. */
	private void importAgain(TestCsv catalog, String priceOfItem2) throws Exception {
		String file = new String(catalog.file().getBytes(), StandardCharsets.UTF_8).replace(",120,", "," + priceOfItem2 + ",");
		mvc.perform(multipart("/api/admin/imports?category=DRPONG")
				.file(new MockMultipartFile("file", "again.csv", "text/csv", file.getBytes(StandardCharsets.UTF_8)))
				.with(ADMIN)).andExpect(status().isOk());
	}

	/** The search finds exactly these items, in this order (group name, then price). */
	private void found(MockHttpServletRequestBuilder search, Integer... itemIds) throws Exception {
		mvc.perform(search.with(ADMIN)).andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(itemIds.length))
				.andExpect(jsonPath("$.items[*].itemId", is(List.of(itemIds))));
	}

	private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
		return request.with(ADMIN).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
	}

}
