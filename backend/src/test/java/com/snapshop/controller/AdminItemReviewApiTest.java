package com.snapshop.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import java.util.stream.Collectors;
import java.util.stream.LongStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * New items the file put together with known items of more than one group: the system chose a group, an admin checks it.
 *
 * <p>The cushions NO.01 (items 51, 52), NO.02 (54) and NO.03 (58) have a group each. The second file puts 51, 52 and
 * 54 together with the new items 55, 56 (no price) and 57, whose name says NO.03. It also brings the catalog of
 * {@link AdminRuleGroupApiTest}: one item waits in its rule group and one rule group can be merged.
 */
@IntegrationTest
class AdminItemReviewApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");
	static final String NO1 = "Cushion NO.01 15g";
	static final String NO2 = "Cushion NO.02 15g";
	static final String NO3 = "Cushion NO.03 30g";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void importTheItemsToCheck() throws Exception {
		importTheCushionsOfThreeGroups();
		importTheSecondFile();
	}

	private void importTheCushionsOfThreeGroups() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
		upload(new TestCsv().item(51, "100", "E051", NO1).item(52, "110", "E051", NO1)
				.item(54, "125", "E052", NO2).item(58, "300", "E053", NO3));
	}

	private void importTheSecondFile() throws Exception {
		upload(withItemsToCheck(AdminRuleGroupApiTest.catalog()));
	}

	private void importOnlyTheCushions() throws Exception {
		importTheCushionsOfThreeGroups();
		upload(withItemsToCheck(new TestCsv()));
	}

	private static TestCsv withItemsToCheck(TestCsv csv) {
		return csv.item(51, "100", "E061", NO1).item(52, "110", "E061", NO1)
				.item(54, "125", "E061", NO1).item(58, "300", "E053", NO3)
				.item(55, "130", "E061", NO1).item(56, "1.0พัน", "E061", NO1)
				.item(57, "Dr.PONG " + NO3, "290", "Shop 57", "E061", NO1);
	}

	/** Other test classes share the database and do not know about uploaded pictures. */
	@AfterEach
	void forgetUploads() {
		jdbc.sql("TRUNCATE product_image").update();
	}

	@Test
	void listsTheItemsOutsideRuleGroupsWithTheGroupChosenForThem() throws Exception {
		jdbc.sql("INSERT INTO product_image (item_id, format, byte_size) VALUES (52, 'JPEG', 1), (55, 'PNG', 1)").update();
		assertThat(statuses(16, 55, 56, 57)).isEqualTo("16:REVIEW 55:REVIEW 56:REVIEW 57:REVIEW");

		reviews().andExpect(status().isOk())
				.andExpect(jsonPath("$[*].item.itemId", contains(55, 56, 57)))
				.andExpect(jsonPath("$[0].item.displayName").value("Dr.PONG " + NO1))
				.andExpect(jsonPath("$[0].item.shopName").value("Shop 55"))
				.andExpect(jsonPath("$[0].item.shopType").value("REGULAR"))
				.andExpect(jsonPath("$[0].item.price").value(130))
				.andExpect(jsonPath("$[0].item.link").value("https://s.shopee.co.th/a55"))
				.andExpect(jsonPath("$[0].item.imageUrl").value("/product-images/55?v=1"))
				.andExpect(jsonPath("$[1].item.price").doesNotExist())
				.andExpect(jsonPath("$[0].group.code").value(code(NO1)))
				.andExpect(jsonPath("$[0].group.name").value(NO1))
				.andExpect(jsonPath("$[0].group.visibleCount").value(2))
				.andExpect(jsonPath("$[0].group.minPrice").value(100))
				.andExpect(jsonPath("$[0].group.maxPrice").value(110))
				.andExpect(jsonPath("$[0].group.imageUrl").value("/product-images/52?v=1"));
	}

	@Test
	void aChosenGroupThatTheSiteDoesNotShowIsStillNamed() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = 'OUT_OF_STOCK' WHERE item_id IN (51, 52)").update();

		reviews().andExpect(jsonPath("$[0].group.name").value(NO1))
				.andExpect(jsonPath("$[0].group.visibleCount").value(0))
				.andExpect(jsonPath("$[0].group.minPrice").doesNotExist());
	}

	@Test
	void offersTheGroupsWithASimilarNameClosestToTheItemsOwnNameFirst() throws Exception {
		reviews().andExpect(jsonPath("$[0].similarGroups[*].name", contains(NO2, NO3)))
				.andExpect(jsonPath("$[2].similarGroups[*].name", contains(NO3, NO2)))
				.andExpect(jsonPath("$[2].similarGroups[0].visibleCount").value(1))
				.andExpect(jsonPath("$[2].similarGroups[0].minPrice").value(300));
	}

	@Test
	void offersEveryGroupOnTheSiteWhenNoNameTellsTheGroupsApart() throws Exception {
		importOnlyTheCushions();

		reviews().andExpect(jsonPath("$[2].item.itemId").value(57))
				.andExpect(jsonPath("$[2].group.name").value(NO1))
				.andExpect(jsonPath("$[2].similarGroups[*].name", contains(NO3, NO2)));

		jdbc.sql("UPDATE marketplace_product SET status = 'OUT_OF_STOCK' WHERE item_id = 58").update();

		reviews().andExpect(jsonPath("$[2].similarGroups[*].name", contains(NO2)));
	}

	@Test
	void itemsWaitUntilTheyAreCheckedHoweverOftenTheFileIsImported() throws Exception {
		importTheSecondFile();

		assertThat(statuses(16, 55, 56, 57)).isEqualTo("16:REVIEW 55:REVIEW 56:REVIEW 57:REVIEW");
		counts().andExpect(jsonPath("$.items").value(3)).andExpect(jsonPath("$.ruleGroupItems").value(1));
	}

	@Test
	void countsWhatWaitsOnBothReviewPagesAsTheirListsDo() throws Exception {
		counts().andExpect(status().isOk())
				.andExpect(jsonPath("$.items").value(3))
				.andExpect(jsonPath("$.ruleGroups").value(1))
				.andExpect(jsonPath("$.ruleGroupItems").value(1))
				.andExpect(jsonPath("$.mergeableRuleGroups").value(1));
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN)).andExpect(jsonPath("$[*].pendingCount", contains(1, 0)));

		mvc.perform(post("/api/admin/products/{itemId}/deactivate", 55).with(ADMIN)).andExpect(status().isNoContent());

		counts().andExpect(jsonPath("$.items").value(2));
		reviews().andExpect(jsonPath("$[*].item.itemId", contains(56, 57)));
	}

	@Test
	void countsNothingWhenNothingWaits() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();

		counts().andExpect(jsonPath("$.items").value(0)).andExpect(jsonPath("$.ruleGroups").value(0))
				.andExpect(jsonPath("$.ruleGroupItems").value(0)).andExpect(jsonPath("$.mergeableRuleGroups").value(0));
		reviews().andExpect(jsonPath("$").isEmpty());
	}

	@Test
	void confirmingTheChosenGroupPutsTheItemOnTheSite() throws Exception {
		confirm(55, code(NO1)).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("OK"))
				.andExpect(jsonPath("$.onUserSite").value(true));

		reviews().andExpect(jsonPath("$[*].item.itemId", contains(56, 57)));
		mvc.perform(get("/api/product-types/{code}", code(NO1)))
				.andExpect(jsonPath("$.offers[*].itemId", contains(51, 52, 55)));
	}

	@Test
	void confirmingAnotherGroupMovesTheItemThere() throws Exception {
		confirm(57, code(NO3).toLowerCase()).andExpect(status().isOk())
				.andExpect(jsonPath("$.productTypeCode").value(code(NO3)));

		assertThat(statuses(57)).isEqualTo("57:OK");
		mvc.perform(get("/api/product-types/{code}", code(NO3)))
				.andExpect(jsonPath("$.offers[*].itemId", contains(57, 58)));
	}

	@Test
	void aConfirmedItemWithoutAPriceWaitsForTheFeed() throws Exception {
		confirm(56, code(NO1)).andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PRICE_PENDING"))
				.andExpect(jsonPath("$.onUserSite").value(false));

		counts().andExpect(jsonPath("$.items").value(2));
	}

	@Test
	void aRefusedConfirmationChangesNothing() throws Exception {
		confirm(55, "PT999999").andExpect(status().isNotFound());
		confirm(55, code("Calmmea B5 Aqua Gel")).andExpect(status().isConflict());
		confirm(55, " ").andExpect(status().isBadRequest());
		confirm(999, code(NO1)).andExpect(status().isNotFound());
		confirm(51, code(NO2)).andExpect(status().isConflict());

		reviews().andExpect(jsonPath("$[0].item.itemId").value(55))
				.andExpect(jsonPath("$[0].group.name").value(NO1));
		assertThat(jdbc.sql("""
				SELECT t.type_name FROM marketplace_product p JOIN product_type t USING (product_type_id)
				WHERE p.item_id = 51""").query(String.class).single()).isEqualTo(NO1);
	}

	@Test
	void aSecondConfirmationIsRefusedAndTheFirstStands() throws Exception {
		confirm(55, code(NO1)).andExpect(status().isOk());

		confirm(55, code(NO2)).andExpect(status().isConflict());

		mvc.perform(get("/api/product-types/{code}", code(NO1)))
				.andExpect(jsonPath("$.offers[*].itemId", contains(51, 52, 55)));
	}

	@Test
	void needsAdminLogin() throws Exception {
		mvc.perform(get("/api/admin/item-reviews")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/review-counts")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/item-reviews/55/confirm").contentType(MediaType.APPLICATION_JSON)
				.content("{\"productTypeCode\":\"PT000001\"}")).andExpect(status().isUnauthorized());
	}

	private ResultActions reviews() throws Exception {
		return mvc.perform(get("/api/admin/item-reviews").with(ADMIN));
	}

	private ResultActions counts() throws Exception {
		return mvc.perform(get("/api/admin/review-counts").with(ADMIN));
	}

	private ResultActions confirm(long itemId, String groupCode) throws Exception {
		return mvc.perform(post("/api/admin/item-reviews/{itemId}/confirm", itemId).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"productTypeCode\":\"" + groupCode + "\"}"));
	}

	private void upload(TestCsv csv) throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv.file()).with(ADMIN)).andExpect(status().isOk());
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
	}

	private String statuses(long... itemIds) {
		return LongStream.of(itemIds).mapToObj(id -> id + ":" + jdbc.sql(
				"SELECT status FROM marketplace_product WHERE active_flag = 'Y' AND item_id = ?").param(id)
				.query(String.class).single()).collect(Collectors.joining(" "));
	}

}
