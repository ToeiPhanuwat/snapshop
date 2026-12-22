package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
class PublicApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void importCatalog() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
		upload(baseCatalog());
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'MALL' WHERE item_id = 1").update();
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'PREFERRED' WHERE item_id = 2").update();
	}

	/** Serum: 2 offers (100, 120); Cream: 1 (50); Toner: 1 OK (80) + 1 waiting for its price from the feed. */
	static TestCsv baseCatalog() {
		return csv()
				.item(1, "promo Dr.PONG Serum 15ml", "100", "Shop A", "E001", "Dr.PONG Serum")
				.item(2, "Dr.PONG Serum 16ml", "120", "Shop B", "E001", "Dr.PONG Serum")
				.item(3, "50", "U001", "Cream")
				.item(4, "80", "E002", "Toner")
				.item(5, "1.0พัน", "E002", "Toner");
	}

	@Test
	void listsEveryGroupWithAVisibleOfferMostOffersFirst() throws Exception {
		mvc.perform(get("/api/product-types"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(3))
				.andExpect(jsonPath("$.items[*].name", contains("Dr.PONG Serum", "Cream", "Toner")))
				.andExpect(jsonPath("$.items[0].code").isString())
				.andExpect(jsonPath("$.items[0].offerCount").value(2))
				.andExpect(jsonPath("$.items[0].minPrice").value(100))
				.andExpect(jsonPath("$.items[0].maxPrice").value(120))
				.andExpect(jsonPath("$.items[2].offerCount").value(1));
	}

	@Test
	void groupsCanBeSortedByTheirStartingPrice() throws Exception {
		mvc.perform(get("/api/product-types").param("sort", "PRICE_ASC"))
				.andExpect(jsonPath("$.items[*].name", contains("Cream", "Toner", "Dr.PONG Serum")));
		mvc.perform(get("/api/product-types").param("sort", "PRICE_DESC"))
				.andExpect(jsonPath("$.items[*].name", contains("Dr.PONG Serum", "Toner", "Cream")));
	}

	@Test
	void groupsCanBeFilteredByHowManyOffersTheyHave() throws Exception {
		mvc.perform(get("/api/product-types").param("minOffers", "2"))
				.andExpect(jsonPath("$.total").value(1))
				.andExpect(jsonPath("$.items[*].name", contains("Dr.PONG Serum")));
		mvc.perform(get("/api/product-types").param("minOffers", "1").param("q", "cre"))
				.andExpect(jsonPath("$.total").value(1))
				.andExpect(jsonPath("$.items[*].name", contains("Cream")));
		mvc.perform(get("/api/product-types").param("minOffers", "3")).andExpect(jsonPath("$.total").value(0));
	}

	@Test
	void rejectsUnknownGroupSortAndNegativeOfferCount() throws Exception {
		mvc.perform(get("/api/product-types").param("sort", "NAME; DROP")).andExpect(status().isBadRequest());
		mvc.perform(get("/api/product-types").param("minOffers", "-1")).andExpect(status().isBadRequest());
	}

	@Test
	void groupWithoutAPictureLinksToItsCheapestOffer() throws Exception {
		mvc.perform(get("/api/product-types"))
				.andExpect(jsonPath("$.items[0].link").value("https://s.shopee.co.th/a1"));
		mvc.perform(get("/api/product-types/{code}", serumCode()))
				.andExpect(jsonPath("$.link").value("https://s.shopee.co.th/a1"));
	}

	@Test
	void groupDetailListsOffersCheapestFirstWithDisplayNameAndLink() throws Exception {
		String code = serumCode();

		mvc.perform(get("/api/product-types/{code}", code))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.offers[*].itemId", contains(1, 2)))
				.andExpect(jsonPath("$.offers[0].displayName").value("promo Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$.offers[0].namePrefix").value("promo"))
				.andExpect(jsonPath("$.offers[0].shopType").value("MALL"))
				.andExpect(jsonPath("$.offers[0].link").value("https://s.shopee.co.th/a1"))
				.andExpect(jsonPath("$.offers[1].shopType").value("PREFERRED"));
	}

	@Test
	void productShowsEveryFieldInItsPlace() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/one' WHERE item_id = 1").update();

		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.product.itemId").value(1))
				.andExpect(jsonPath("$.product.displayName").value("promo Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$.product.namePrefix").value("promo"))
				.andExpect(jsonPath("$.product.nameCore").value("Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$.product.shopName").value("Shop A"))
				.andExpect(jsonPath("$.product.shopType").value("MALL"))
				.andExpect(jsonPath("$.product.price").value(100.0))
				.andExpect(jsonPath("$.product.soldText").value("10"))
				.andExpect(jsonPath("$.product.soldCount").value(10))
				.andExpect(jsonPath("$.product.link").value("https://s.shopee.co.th/a1"))
				.andExpect(jsonPath("$.product.productTypeCode").value(serumCode()))
				.andExpect(jsonPath("$.product.typeName").value("Dr.PONG Serum"))
				.andExpect(jsonPath("$.product.imageUrl").value("https://cf/one"));
	}

	@Test
	void offersCarryWhatTheFeedKnowsButNeverTheCommission() throws Exception {
		jdbc.sql("""
				UPDATE marketplace_product SET sold_text = '100พัน+', list_price = 250, stock = 0, item_rating = 4.9,
				       shop_rating = 4.5 WHERE item_id = 1""").update();
		jdbc.sql("UPDATE marketplace_product SET sold_text = NULL WHERE item_id = 2").update();

		mvc.perform(get("/api/product-types/{code}", serumCode()))
				.andExpect(jsonPath("$.offers[0].soldText").value("100พัน+"))
				.andExpect(jsonPath("$.offers[0].soldCount").value(100000))
				.andExpect(jsonPath("$.offers[0].listPrice").value(250.0))
				.andExpect(jsonPath("$.offers[0].stock").value(0))
				.andExpect(jsonPath("$.offers[0].itemRating").value(4.9))
				.andExpect(jsonPath("$.offers[0].shopRating").value(4.5))
				.andExpect(jsonPath("$.offers[1].soldCount").value(nullValue()))
				.andExpect(jsonPath("$.offers[1].listPrice").value(nullValue()))
				.andExpect(jsonPath("$.offers[1].stock").value(nullValue()))
				.andExpect(jsonPath("$.offers[1].itemRating").value(nullValue()))
				.andExpect(jsonPath("$.offers[1].shopRating").value(nullValue()))
				.andExpect(jsonPath("$.offers[0].commissionRate").doesNotExist())
				.andExpect(jsonPath("$.offers[0].commissionAmount").doesNotExist());
	}

	@Test
	void groupImageAndLinkComeFromTheCheapestOfferEvenWhenAMallOfferHasAPictureToo() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'REGULAR', image_url = 'https://cf/one' WHERE item_id = 1").update();
		jdbc.sql("UPDATE marketplace_product SET shop_type = 'MALL', image_url = 'https://cf/two' WHERE item_id = 2").update();

		mvc.perform(get("/api/product-types"))
				.andExpect(jsonPath("$.items[0].image.url").value("https://cf/one"))
				.andExpect(jsonPath("$.items[0].image.shopName").value("Shop A"))
				.andExpect(jsonPath("$.items[0].link").value("https://s.shopee.co.th/a1"));
	}

	@Test
	void groupImageFallsBackToTheCheapestOfferThatHasOne() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/two' WHERE item_id = 2").update();

		mvc.perform(get("/api/product-types"))
				.andExpect(jsonPath("$.items[0].image.url").value("https://cf/two"))
				.andExpect(jsonPath("$.items[0].image.shopName").value("Shop B"))
				.andExpect(jsonPath("$.items[0].link").value("https://s.shopee.co.th/a2"));
		mvc.perform(get("/api/product-types/{code}", serumCode()))
				.andExpect(jsonPath("$.offers[0].imageUrl").doesNotExist())
				.andExpect(jsonPath("$.offers[1].imageUrl").value("https://cf/two"));
	}

	@Test
	void groupWithoutAnyImageHasNoImage() throws Exception {
		mvc.perform(get("/api/product-types")).andExpect(jsonPath("$.items[0].image").doesNotExist());
	}

	@Test
	void groupWithoutAVisibleOfferIsNotFound() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = 'OUT_OF_STOCK' WHERE item_id = 3").update();
		String creamCode = jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = 'Cream'")
				.query(String.class).single();

		mvc.perform(get("/api/product-types/{code}", creamCode)).andExpect(status().isNotFound());
	}

	@Test
	void productsCanBeFilteredAndSorted() throws Exception {
		mvc.perform(get("/api/products")).andExpect(jsonPath("$.items[*].itemId", contains(3, 4, 1, 2)));
		mvc.perform(get("/api/products").param("sort", "PRICE_DESC"))
				.andExpect(jsonPath("$.items[*].itemId", contains(2, 1, 4, 3)));
		mvc.perform(get("/api/products").param("shopType", "PREFERRED"))
				.andExpect(jsonPath("$.items[*].itemId", contains(2)));
		mvc.perform(get("/api/products").param("q", "15ML"))
				.andExpect(jsonPath("$.items[*].itemId", contains(1)));
		mvc.perform(get("/api/products").param("typeCode", serumCode()).param("size", "1").param("page", "1"))
				.andExpect(jsonPath("$.items", hasSize(1)))
				.andExpect(jsonPath("$.total").value(2));
	}

	@Test
	void rejectsUnknownSortAndHugePage() throws Exception {
		mvc.perform(get("/api/products").param("sort", "DROP TABLE")).andExpect(status().isBadRequest());
		mvc.perform(get("/api/products").param("size", "1000")).andExpect(status().isBadRequest());
	}

	@Test
	void productDetailHasPriceHistory() throws Exception {
		upload(csv()
				.item(1, "promo Dr.PONG Serum 15ml", "90", "Shop A", "E001", "Dr.PONG Serum")
				.item(2, "Dr.PONG Serum 16ml", "120", "Shop B", "E001", "Dr.PONG Serum"));

		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.product.price").value(90))
				.andExpect(jsonPath("$.priceHistory[*].price", contains(100.0)));
	}

	@Test
	void linkFallsBackToProductUrlWhenNoAffiliateLink() throws Exception {
		upload(baseCatalog().line(
				"6,,Dr.PONG Serum 20ml,130,0,Shop C,5%,฿1,https://shopee.co.th/product/77/6,,E001,Dr.PONG Serum,,"));

		mvc.perform(get("/api/products/{itemId}", 6))
				.andExpect(jsonPath("$.product.link").value("https://shopee.co.th/product/77/6"));
	}

	@Test
	void hiddenProductIsNotFound() throws Exception {
		mvc.perform(get("/api/products/{itemId}", 5)).andExpect(status().isNotFound());
		mvc.perform(get("/api/products/{itemId}", 999)).andExpect(status().isNotFound());
	}

	private String serumCode() {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = 'Dr.PONG Serum'")
				.query(String.class).single();
	}

	private void upload(TestCsv csv) throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv.file()).with(httpBasic("test-admin", "test-admin-password")))
				.andExpect(status().isOk());
	}

}
