package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@IntegrationTest
class AdminImportControllerTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void emptyDatabase() {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
	}

	@Test
	void importsRealFile() throws Exception {
		upload(TestCsv.fixture())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.rowCount").value(431))
				.andExpect(jsonPath("$.insertedCount").value(431))
				.andExpect(jsonPath("$.newTypeCount").value(205))
				.andExpect(jsonPath("$.priceChangedCount").value(0));

		assertThat(statusCounts()).containsExactlyInAnyOrderEntriesOf(
				Map.of("OK", 355L, "REVIEW", 45L, "PRICE_PENDING", 31L));
		assertThat(count("SELECT count(*) FROM marketplace_product WHERE name_prefix <> ''")).isEqualTo(281);
		assertThat(count("SELECT count(*) FROM marketplace_product WHERE rule_type_id IS NOT NULL")).isEqualTo(96);
		assertThat(count("SELECT count(*) FROM product_type WHERE kind = 'RULE'")).isEqualTo(16);
	}

	@Test
	void storesBothGroupsAndHoldsRuleItemsBackUntilReviewed() throws Exception {
		upload(csv().ruleItem(1, "100", "E001", "Aqua Gel 10 g", "R003", "Calmmea B5 Aqua Gel")
				.ruleItem(2, "120", "E002", "Aqua Gel x6", "R003", "Calmmea B5 Aqua Gel")
				.ruleItem(3, "300", "E003", "CoQ10 30 mg", "R004", "CoQ10")
				.ruleItem(4, "320", "E003", "CoQ10 30 mg", "R004", "CoQ10")
				.item(5, "50", "E004", "Cream").file())
				.andExpect(status().isOk());

		assertThat(jdbc.sql("""
				SELECT mp.item_id || ':' || e.kind || ':' || coalesce(r.type_name, '-') || ':' || mp.status
				FROM marketplace_product mp
				JOIN product_type e ON e.product_type_id = mp.product_type_id
				LEFT JOIN product_type r ON r.product_type_id = mp.rule_type_id
				ORDER BY mp.item_id""").query(String.class).list())
				.containsExactly("1:NAME:Calmmea B5 Aqua Gel:REVIEW", "2:NAME:Calmmea B5 Aqua Gel:REVIEW",
						"3:NAME:CoQ10:OK", "4:NAME:CoQ10:OK", "5:NAME:-:OK");
	}

	@Test
	void storedItemKeepsItsRuleGroupWhenTheNextFileSaysOtherwise() throws Exception {
		upload(csv().ruleItem(1, "100", "E001", "Serum", "R001", "Sachet").item(3, "110", "E001", "Serum")
				.item(2, "120", "E002", "Toner").file());

		upload(csv().ruleItem(1, "90", "E001", "Serum", "R007", "Other").item(3, "110", "E001", "Serum")
				.ruleItem(2, "120", "E002", "Toner", "R007", "Other").file())
				.andExpect(status().isOk());

		assertThat(jdbc.sql("""
				SELECT mp.item_id || ':' || coalesce(r.type_name, '-') || ':' || mp.status
				FROM marketplace_product mp LEFT JOIN product_type r ON r.product_type_id = mp.rule_type_id
				WHERE mp.active_flag = 'Y' ORDER BY mp.item_id""").query(String.class).list())
				.containsExactly("1:Sachet:OK", "2:-:OK", "3:-:OK");
	}

	@Test
	void importingSameFileAgainChangesNothing() throws Exception {
		upload(TestCsv.fixture()).andExpect(status().isOk());

		upload(TestCsv.fixture())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.insertedCount").value(0))
				.andExpect(jsonPath("$.priceChangedCount").value(0))
				.andExpect(jsonPath("$.unchangedCount").value(431))
				.andExpect(jsonPath("$.notInLatestCount").value(0))
				.andExpect(jsonPath("$.newTypeCount").value(0));

		assertThat(count("SELECT count(*) FROM marketplace_product")).isEqualTo(431);
		assertThat(count("SELECT count(*) FROM product_type")).isEqualTo(221);
	}

	@Test
	void nextRoundRecordsPriceChangeHidesMissingItemAndAddsNewItemToExistingGroup() throws Exception {
		upload(csv().item(1, "100", "E001", "Serum").item(2, "120", "E001", "Serum").item(3, "50", "U001", "Cream")
				.file());

		upload(csv().item(1, "90", "E005", "Serum").item(2, "120", "E005", "Serum").item(4, "95", "E005", "Serum")
				.file())
				.andExpect(jsonPath("$.priceChangedCount").value(1))
				.andExpect(jsonPath("$.insertedCount").value(1))
				.andExpect(jsonPath("$.unchangedCount").value(1))
				.andExpect(jsonPath("$.notInLatestCount").value(1))
				.andExpect(jsonPath("$.newTypeCount").value(0));

		assertThat(jdbc.sql("""
				SELECT price || ':' || active_flag || ':' || coalesce(deactivation_reason, '-')
				FROM marketplace_product WHERE item_id = 1 ORDER BY product_id""").query(String.class).list())
				.containsExactly("100.00:N:PRICE_CHANGED", "90.00:Y:-");
		assertThat(jdbc.sql("SELECT status FROM marketplace_product WHERE item_id = 3").query(String.class).single())
				.isEqualTo("NOT_IN_LATEST");
		assertThat(count("SELECT count(DISTINCT product_type_id) FROM marketplace_product WHERE item_id IN (1, 2, 4)"))
				.isEqualTo(1);
	}

	@Test
	void importAtTheSamePriceTakesOverTheNewSalesAndCommission() throws Exception {
		upload(serum("100", "10", "5%", "฿5.00")).andExpect(status().isOk());

		upload(serum("100", "1.2พัน", "7%", "฿7.00"))
				.andExpect(jsonPath("$.priceChangedCount").value(0))
				.andExpect(jsonPath("$.unchangedCount").value(1));

		assertThat(storedVersions()).containsExactly("1:100.00:1.2พัน:7.00:7.00");
		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(jsonPath("$.product.soldText").value("1.2พัน"))
				.andExpect(jsonPath("$.product.soldCount").value(1200));
	}

	@Test
	void salesAndCommissionTheFileDoesNotGiveKeepTheirStoredValues() throws Exception {
		upload(serum("100", "10", "5%", "฿5.00")).andExpect(status().isOk());

		upload(serum("100", "", "", "฿7.00")).andExpect(status().isOk());
		assertThat(storedVersions()).containsExactly("1:100.00:10:5.00:7.00");

		upload(serum("100", "20", "8%", "1.5พัน")).andExpect(status().isOk());
		assertThat(storedVersions()).containsExactly("1:100.00:20:8.00:7.00");
	}

	@Test
	void importWithAnAbbreviatedPriceTakesOverTheNewSalesAndCommission() throws Exception {
		upload(serum("1000", "10", "5%", "฿50.00")).andExpect(status().isOk());

		upload(serum("1.0พัน", "900", "7%", "฿71.89")).andExpect(jsonPath("$.unchangedCount").value(1));

		assertThat(storedVersions()).containsExactly("1:1000.00:900:7.00:71.89");
	}

	@Test
	void importAtTheSamePriceKeepsTheStoredNameAndShop() throws Exception {
		upload(csv().item(1, "Dr.PONG Serum", "100", "Shop A", "E001", "Serum").file()).andExpect(status().isOk());

		upload(csv().item(1, "Dr.PONG Serum new", "100", "Shop B", "E001", "Serum").file()).andExpect(status().isOk());

		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(jsonPath("$.product.displayName").value("Dr.PONG Serum"))
				.andExpect(jsonPath("$.product.shopName").value("Shop A"));
	}

	@Test
	void previewOfRealFileChangesNothingAndMatchesTheRealImport() throws Exception {
		preview(TestCsv.fixture())
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.fileName").value("drpong_new_grouped_20261117.csv"))
				.andExpect(jsonPath("$.rowCount").value(431))
				.andExpect(jsonPath("$.insertedCount").value(431))
				.andExpect(jsonPath("$.newTypeCount").value(205))
				.andExpect(jsonPath("$.newTypes.length()").value(205))
				.andExpect(jsonPath("$.newRuleTypes.length()").value(16))
				.andExpect(jsonPath("$.toReview.length()").value(45))
				.andExpect(jsonPath("$.ruleReviewCount").value(45))
				.andExpect(jsonPath("$.autoPassedCount").value(51))
				.andExpect(jsonPath("$.feedItemCount").value(431));
		assertThat(count("SELECT count(*) FROM marketplace_product") + count("SELECT count(*) FROM import_batch"))
				.isZero();

		upload(TestCsv.fixture())
				.andExpect(jsonPath("$.insertedCount").value(431))
				.andExpect(jsonPath("$.newTypeCount").value(205));
	}

	@Test
	void previewOfNextRoundListsPriceChangesHiddenItemsAndFeedLookups() throws Exception {
		upload(csv().item(1, "100", "E001", "Serum").item(2, "120", "E001", "Serum").item(3, "50", "U001", "Cream")
				.file()).andExpect(status().isOk());

		preview(csv().item(1, "90", "E001", "Serum").item(2, "1.0พัน", "E001", "Serum").item(4, "70", "U009", "Toner")
				.file())
				.andExpect(jsonPath("$.priceChangedCount").value(1))
				.andExpect(jsonPath("$.priceChanges[0].itemId").value(1))
				.andExpect(jsonPath("$.priceChanges[0].name").value("Dr.PONG Serum"))
				.andExpect(jsonPath("$.priceChanges[0].oldPrice").value(100))
				.andExpect(jsonPath("$.priceChanges[0].newPrice").value(90))
				.andExpect(jsonPath("$.toHide[*].itemId", contains(3)))
				.andExpect(jsonPath("$.toReview.length()").value(0))
				.andExpect(jsonPath("$.feedItemCount").value(3))
				.andExpect(jsonPath("$.newTypes", contains("Toner")));
	}

	@Test
	void previewOfAnInvalidFileListsItsRowErrors() throws Exception {
		preview(csv().item(1, "100", "", "Serum").file())
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors", hasItem("แถว 2: รหัสกลุ่มว่าง")));
	}

	@Test
	void rejectsInvalidFileWithReasonsAndStoresNothing() throws Exception {
		upload(csv().item(1, "100", "", "Serum").file())
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors", hasItem("แถว 2: รหัสกลุ่มว่าง")));

		assertThat(count("SELECT count(*) FROM import_batch")).isZero();
	}

	@Test
	void listsTheTwentyNewestImportsNewestFirst() throws Exception {
		for (int price = 1; price <= 21; price++) {
			upload(csv().item(1, String.valueOf(price), "E001", "Serum").file()).andExpect(status().isOk());
		}

		mvc.perform(get("/api/admin/imports").with(httpBasic("test-admin", "test-admin-password")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(20))
				.andExpect(jsonPath("$[0].batchId").value(21))
				.andExpect(jsonPath("$[0].categoryCode").value("DRPONG"))
				.andExpect(jsonPath("$[0].rowCount").value(1))
				.andExpect(jsonPath("$[0].priceChangedCount").value(1))
				.andExpect(jsonPath("$[19].batchId").value(2));
	}

	@Test
	void requiresAdminLogin() throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(TestCsv.fixture())).andExpect(status().isUnauthorized());
		mvc.perform(multipart("/api/admin/imports/preview?category=DRPONG").file(TestCsv.fixture()))
				.andExpect(status().isUnauthorized());
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(TestCsv.fixture()).with(httpBasic("test-admin", "wrong")))
				.andExpect(status().isUnauthorized());
	}

	private ResultActions upload(MockMultipartFile file) throws Exception {
		return mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(file).with(httpBasic("test-admin", "test-admin-password")));
	}

	private ResultActions preview(MockMultipartFile file) throws Exception {
		return mvc.perform(multipart("/api/admin/imports/preview?category=DRPONG").file(file)
				.with(httpBasic("test-admin", "test-admin-password")));
	}

	/** A file with one item, whose price, sales and commission are written as Shopee shows them. */
	private static MockMultipartFile serum(String price, String sold, String commissionRate, String commission) {
		return csv().line("1,,Dr.PONG Serum," + price + "," + sold + ",Shop A," + commissionRate + "," + commission
				+ ",https://shopee.co.th/product/77/1,https://s.shopee.co.th/a1,E001,Serum,,").file();
	}

	/** Every stored row as id:price:sales:rate:amount, so a new price version would show as a second line. */
	private List<String> storedVersions() {
		return jdbc.sql("""
				SELECT concat_ws(':', product_id, price, sold_text, commission_rate, commission_amount)
				FROM marketplace_product ORDER BY product_id""").query(String.class).list();
	}

	private Map<String, Long> statusCounts() {
		return jdbc.sql("SELECT status, count(*) AS n FROM marketplace_product GROUP BY status")
				.query((rs, i) -> Map.entry(rs.getString("status"), rs.getLong("n")))
				.list().stream().collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
	}

	private long count(String sql) {
		return jdbc.sql(sql).query(Long.class).single();
	}

}
