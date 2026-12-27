package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import java.util.Arrays;
import java.util.stream.Collectors;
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
 * Reviewing a rule group (กลุ่มตามกฎ) against the name groups (กลุ่มตามชื่อ) its items sit in.
 *
 * <p>Catalog: R003 has items 11 (E011), 12 and 13 (E012), and 16 (E013, alone, no price); E011 also holds 15 and 33,
 * E012 also holds 14. Only 16 waits for review: the other name groups show on their own. R009 has 31 (E031, with 32)
 * and 33 (E011): nothing waits, but it can still be merged. R004 sits in one name group, E021, and is never listed.
 */
@IntegrationTest
class AdminRuleGroupApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void importCatalog() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
		upload(catalog());
	}

	@Test
	void listsRuleGroupsToReviewOrMergeWithTheNameGroupsTheyTouch() throws Exception {
		assertThat(statuses(11, 12, 13, 16, 31, 33)).isEqualTo("11:OK 12:OK 13:OK 16:REVIEW 31:OK 33:OK");
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[*].name", contains("Calmmea B5 Aqua Gel", "Other")))
				.andExpect(jsonPath("$[0].code").value(code("Calmmea B5 Aqua Gel")))
				.andExpect(jsonPath("$[0].pendingCount").value(1))
				.andExpect(jsonPath("$[0].nameGroups[*].code",
						contains(code("Aqua Gel 10 g"), code("Aqua Gel x6"), code("Aqua Gel 50 g"))))
				.andExpect(jsonPath("$[0].nameGroups[0].mergedIntoCode").doesNotExist())
				.andExpect(jsonPath("$[0].nameGroups[0].items[*].itemId", contains(11, 15, 33)))
				.andExpect(jsonPath("$[0].nameGroups[0].items[*].inRule", contains(true, false, false)))
				.andExpect(jsonPath("$[0].nameGroups[2].items[0].price").doesNotExist())
				.andExpect(jsonPath("$[0].nameGroups[2].items[0].status").value("REVIEW"))
				.andExpect(jsonPath("$[1].pendingCount").value(0))
				.andExpect(jsonPath("$[1].nameGroups[*].code", contains(code("Aqua Gel 10 g"), code("Other cream"))));
	}

	/** Other test classes share the database and do not know about uploaded pictures. */
	@AfterEach
	void forgetUploads() {
		jdbc.sql("TRUNCATE product_image").update();
	}

	@Test
	void eachItemShowsTheFeedPictureElseTheUploadedOne() throws Exception {
		jdbc.sql("INSERT INTO product_image (item_id, format, byte_size) VALUES (11, 'JPEG', 1), (15, 'PNG', 1)").update();
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-15' WHERE item_id = 15").update();

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].nameGroups[0].items[*].itemId", contains(11, 15, 33)))
				.andExpect(jsonPath("$[0].nameGroups[0].items[0].imageUrl").value("/product-images/11?v=1"))
				.andExpect(jsonPath("$[0].nameGroups[0].items[1].imageUrl").value("https://cf/feed-15"))
				.andExpect(jsonPath("$[0].nameGroups[0].items[2].imageUrl").doesNotExist());
	}

	@Test
	void confirmingMergesTickedNameGroupsUnderTheRuleNameAndPassesEveryRuleItem() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel 10 g", "Aqua Gel x6", "Aqua Gel 50 g")
				.andExpect(status().isNoContent());

		assertThat(statuses(11, 12, 16, 33)).isEqualTo("11:OK 12:OK 16:PRICE_PENDING 33:OK");
		mvc.perform(get("/api/product-types/{code}", code("Calmmea B5 Aqua Gel")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Calmmea B5 Aqua Gel"))
				.andExpect(jsonPath("$.offers[*].itemId", contains(33, 11, 15, 12, 13, 14)));
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[*].name", contains("Other")));
	}

	@Test
	void untickedNameGroupKeepsItsOwnPlaceAndItsRuleItemsStillPass() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());

		assertThat(statuses(11, 12, 16)).isEqualTo("11:OK 12:OK 16:PRICE_PENDING");
		mvc.perform(get("/api/product-types/{code}", code("Aqua Gel 10 g")))
				.andExpect(jsonPath("$.offers[*].itemId", contains(33, 11, 15)));
		mvc.perform(get("/api/product-types/{code}", code("Calmmea B5 Aqua Gel")))
				.andExpect(jsonPath("$.offers[*].itemId", contains(12, 13, 14)));
	}

	@Test
	void mergedNameGroupCodeLeadsToTheRuleGroupItWasMergedInto() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());

		mvc.perform(get("/api/product-types/{code}", code("Aqua Gel x6")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value(code("Calmmea B5 Aqua Gel")))
				.andExpect(jsonPath("$.name").value("Calmmea B5 Aqua Gel"));
		mvc.perform(get("/api/product-types/{code}", code("Aqua Gel 10 g")))
				.andExpect(jsonPath("$.code").value(code("Aqua Gel 10 g")));
	}

	@Test
	void mergedNameGroupWhoseRuleGroupIsHiddenIsNotFound() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel 50 g").andExpect(status().isNoContent());

		mvc.perform(get("/api/product-types/{code}", code("Aqua Gel 50 g"))).andExpect(status().isNotFound());
	}

	@Test
	void ruleGroupWithNothingWaitingIsMergedTheSameWayAndLeavesTheList() throws Exception {
		confirm("Other", "Other cream").andExpect(status().isNoContent());

		mvc.perform(get("/api/product-types/{code}", code("Other")))
				.andExpect(jsonPath("$.offers[*].itemId", contains(31, 32)));
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[*].name", contains("Calmmea B5 Aqua Gel")));
	}

	@Test
	void newItemJoiningAConfirmedRuleGroupBringsItBackToTheList() throws Exception {
		confirm("Other", "Other cream").andExpect(status().isNoContent());

		upload(catalog().ruleItem(34, "80", "E031", "Other cream", "R009", "Other"));

		assertThat(statuses(34)).isEqualTo("34:OK");
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[*].name", contains("Calmmea B5 Aqua Gel", "Other")));
	}

	@Test
	void nameGroupMergedIntoOneRuleGroupCannotJoinAnother() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel 10 g").andExpect(status().isNoContent());

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[*].name", contains("Other")))
				.andExpect(jsonPath("$[0].nameGroups[*].mergedIntoCode",
						containsInAnyOrder(null, code("Calmmea B5 Aqua Gel"))));
		confirm("Other", "Aqua Gel 10 g").andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail")
						.value("กลุ่ม " + code("Aqua Gel 10 g") + " รวมเข้ากลุ่มตามกฎอื่นแล้ว"));
	}

	@Test
	void confirmingTwiceEndsInTheSameState() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());

		assertThat(statuses(11, 12, 16)).isEqualTo("11:OK 12:OK 16:PRICE_PENDING");
		assertThat(count("merged_into_type_id IS NOT NULL")).isEqualTo(1);
		assertThat(count("merge_reviewed_at IS NOT NULL")).isEqualTo(1);
	}

	@Test
	void refusesNameGroupsOutsideTheRuleGroupAndUnknownCodes() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "CoQ10 30 mg").andExpect(status().isConflict());
		confirm("Calmmea B5 Aqua Gel", "Calmmea B5 Aqua Gel").andExpect(status().isConflict());
		mvc.perform(post("/api/admin/rule-groups/{code}/confirm", "PT999999").with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"mergeTypeCodes\":[]}"))
				.andExpect(status().isNotFound());
		mvc.perform(post("/api/admin/rule-groups/{code}/confirm", code("Aqua Gel 10 g")).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"mergeTypeCodes\":[]}"))
				.andExpect(status().isNotFound());
		assertThat(statuses(16)).isEqualTo("16:REVIEW");
		assertThat(count("merge_reviewed_at IS NOT NULL")).isZero();
	}

	@Test
	void itemCannotBeMovedIntoARuleGroupByHand() throws Exception {
		move(14, "Calmmea B5 Aqua Gel").andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail")
						.value("ย้ายเข้ากลุ่มตามกฎไม่ได้ ใช้หน้า REVIEW กลุ่มตามกฎเพื่อรวมกลุ่ม"));
	}

	@Test
	void itemsCarryTheLinkTheAdminOpens() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET affiliate_url = NULL WHERE item_id = 15").update();

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].nameGroups[0].items[0].link").value("https://s.shopee.co.th/a11"))
				.andExpect(jsonPath("$[0].nameGroups[0].items[1].link").value("https://shopee.co.th/product/77/15"));
	}

	@Test
	void namesTheGroupsOnTheSiteWithASimilarName() throws Exception {
		jdbc.sql("INSERT INTO product_image (item_id, format, byte_size) VALUES (13, 'JPEG', 1)").update();

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].similarGroups").isEmpty())
				.andExpect(jsonPath("$[1].name").value("Other"))
				.andExpect(jsonPath("$[1].similarGroups[*].code", contains(code("Aqua Gel x6"))))
				.andExpect(jsonPath("$[1].similarGroups[0].name").value("Aqua Gel x6"))
				.andExpect(jsonPath("$[1].similarGroups[0].mergedIntoCode").doesNotExist())
				.andExpect(jsonPath("$[1].similarGroups[0].visibleCount").value(3))
				.andExpect(jsonPath("$[1].similarGroups[0].minPrice").value(500))
				.andExpect(jsonPath("$[1].similarGroups[0].maxPrice").value(520))
				.andExpect(jsonPath("$[1].similarGroups[0].imageUrl").value("/product-images/13?v=1"));

		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].similarGroups[0].mergedIntoCode").value(code("Calmmea B5 Aqua Gel")));
	}

	@Test
	void tellsOfNameGroupsMergedBeforeThatHoldNoneOfItsItemsAnyMore() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());
		upload(catalog().ruleItem(17, "150", "E014", "Aqua Gel 80 g", "R003", "Calmmea B5 Aqua Gel"));
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].pendingCount").value(1))
				.andExpect(jsonPath("$[0].alreadyMerged").isEmpty());

		takeOffSale(12);
		takeOffSale(13);

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].nameGroups[*].code",
						contains(code("Aqua Gel 10 g"), code("Aqua Gel 50 g"), code("Aqua Gel 80 g"))))
				.andExpect(jsonPath("$[0].alreadyMerged[*].code", contains(code("Aqua Gel x6"))))
				.andExpect(jsonPath("$[0].alreadyMerged[0].name").value("Aqua Gel x6"))
				.andExpect(jsonPath("$[0].alreadyMerged[0].visibleCount").value(1))
				.andExpect(jsonPath("$[0].alreadyMerged[0].minPrice").value(520))
				.andExpect(jsonPath("$[0].alreadyMerged[0].maxPrice").value(520))
				.andExpect(jsonPath("$[0].otherRuleGroups").isEmpty())
				.andExpect(jsonPath("$[1].name").value("Other"))
				.andExpect(jsonPath("$[1].alreadyMerged").isEmpty());

		jdbc.sql("UPDATE marketplace_product SET status = 'OUT_OF_STOCK' WHERE item_id = 14").update();
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].alreadyMerged[0].visibleCount").value(0))
				.andExpect(jsonPath("$[0].alreadyMerged[0].minPrice").doesNotExist());

		takeOffSale(14);
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].alreadyMerged").isEmpty());
	}

	@Test
	void tellsWhatElseTheSiteShowsInAnotherRuleGroupOneOfItsNameGroupsWentInto() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel 10 g", "Aqua Gel x6").andExpect(status().isNoContent());

		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].name").value("Other"))
				.andExpect(jsonPath("$[0].nameGroups[0].items[*].itemId", contains(11, 15, 33)))
				.andExpect(jsonPath("$[0].alreadyMerged").isEmpty())
				.andExpect(jsonPath("$[0].otherRuleGroups[*].code", contains(code("Calmmea B5 Aqua Gel"))))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].name").value("Calmmea B5 Aqua Gel"))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].visibleCount").value(3))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].minPrice").value(500))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].maxPrice").value(520));

		takeOffSale(12);
		takeOffSale(13);
		takeOffSale(14);
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].name").value("Calmmea B5 Aqua Gel"))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].visibleCount").value(0))
				.andExpect(jsonPath("$[0].otherRuleGroups[0].minPrice").doesNotExist());
	}

	@Test
	void waitingItemMovedToASimilarGroupIsConfirmedThere() throws Exception {
		upload(catalog()
				.ruleItem(41, "60", "E041", "Night Mask 25 g", "R011", "Night Mask")
				.item(42, "90", "E042", "Night Mask 50 g")
				.item(43, "95", "E042", "Night Mask 50 g"));
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[1].name").value("Night Mask"))
				.andExpect(jsonPath("$[1].similarGroups[*].code", contains(code("Night Mask 50 g"))));

		move(41, "Night Mask 50 g").andExpect(status().isOk());

		assertThat(statuses(41)).isEqualTo("41:REVIEW");
		mvc.perform(get("/api/admin/rule-groups").with(ADMIN))
				.andExpect(jsonPath("$[1].pendingCount").value(1))
				.andExpect(jsonPath("$[1].nameGroups[*].code", contains(code("Night Mask 50 g"))))
				.andExpect(jsonPath("$[1].nameGroups[0].items[*].inRule", contains(true, false, false)))
				.andExpect(jsonPath("$[1].similarGroups").isEmpty());

		confirm("Night Mask", "Night Mask 50 g").andExpect(status().isNoContent());
		mvc.perform(get("/api/product-types/{code}", code("Night Mask")))
				.andExpect(jsonPath("$.offers[*].itemId", contains(41, 42, 43)));
	}

	@Test
	void reviewingOneRuleItemWithoutPriceLeavesItWaitingForTheFeed() throws Exception {
		mvc.perform(post("/api/admin/products/{itemId}/resolve", 16).with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("PRICE_PENDING"));
	}

	@Test
	void adminGroupListShowsKindMembersAndMerge() throws Exception {
		confirm("Calmmea B5 Aqua Gel", "Aqua Gel x6").andExpect(status().isNoContent());

		mvc.perform(get("/api/admin/product-types").param("name", "aqua gel").with(ADMIN))
				.andExpect(jsonPath("$.items[*].name",
						contains("Aqua Gel 10 g", "Aqua Gel 50 g", "Aqua Gel x6", "Calmmea B5 Aqua Gel")))
				.andExpect(jsonPath("$.items[*].kind", contains("NAME", "NAME", "NAME", "RULE")))
				.andExpect(jsonPath("$.items[2].mergedIntoCode").value(code("Calmmea B5 Aqua Gel")))
				.andExpect(jsonPath("$.items[3].activeCount").value(4))
				.andExpect(jsonPath("$.items[*].status", contains("ON_SITE", "HIDDEN", "MERGED", "ON_SITE")));
	}

	@Test
	void requiresAdminLogin() throws Exception {
		mvc.perform(get("/api/admin/rule-groups")).andExpect(status().isUnauthorized());
	}

	static TestCsv catalog() {
		return csv()
				.ruleItem(11, "100", "E011", "Aqua Gel 10 g", "R003", "Calmmea B5 Aqua Gel")
				.ruleItem(12, "500", "E012", "Aqua Gel x6", "R003", "Calmmea B5 Aqua Gel")
				.ruleItem(13, "510", "E012", "Aqua Gel x6", "R003", "Calmmea B5 Aqua Gel")
				.item(14, "520", "E012", "Aqua Gel x6")
				.item(15, "110", "E011", "Aqua Gel 10 g")
				.ruleItem(16, "1.0พัน", "E013", "Aqua Gel 50 g", "R003", "Calmmea B5 Aqua Gel")
				.ruleItem(21, "300", "E021", "CoQ10 30 mg", "R004", "CoQ10")
				.ruleItem(22, "320", "E021", "CoQ10 30 mg", "R004", "CoQ10")
				.ruleItem(31, "70", "E031", "Other cream", "R009", "Other")
				.item(32, "75", "E031", "Other cream")
				.ruleItem(33, "90", "E011", "Aqua Gel 10 g", "R009", "Other");
	}

	private void upload(TestCsv csv) throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv.file()).with(ADMIN)).andExpect(status().isOk());
	}

	private long count(String productTypeCondition) {
		return jdbc.sql("SELECT count(*) FROM product_type WHERE " + productTypeCondition).query(Long.class).single();
	}

	private ResultActions confirm(String ruleName, String... nameGroups) throws Exception {
		String codes = Arrays.stream(nameGroups).map(n -> "\"" + code(n) + "\"").collect(Collectors.joining(","));
		return mvc.perform(post("/api/admin/rule-groups/{code}/confirm", code(ruleName)).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"mergeTypeCodes\":[" + codes + "]}"));
	}

	private ResultActions move(long itemId, String group) throws Exception {
		return mvc.perform(post("/api/admin/products/{itemId}/move", itemId).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"productTypeCode\":\"" + code(group) + "\"}"));
	}

	private void takeOffSale(long itemId) throws Exception {
		mvc.perform(post("/api/admin/products/{itemId}/deactivate", itemId).with(ADMIN))
				.andExpect(status().is2xxSuccessful());
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
	}

	private String statuses(long... itemIds) {
		return Arrays.stream(itemIds).mapToObj(id -> id + ":" + jdbc.sql(
				"SELECT status FROM marketplace_product WHERE active_flag = 'Y' AND item_id = ?").param(id)
				.query(String.class).single()).collect(Collectors.joining(" "));
	}

}
