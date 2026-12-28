package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Search keywords (Dr. PONG, Eucerin, iPhone) under shop categories: adding, importing, and filtering by them. */
@IntegrationTest
class SearchKeywordApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	@AfterEach
	void onlyTheFirstKeywordAndNoProducts() {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch, product_image RESTART IDENTITY CASCADE")
				.update();
		jdbc.sql("DELETE FROM search_keyword WHERE keyword_code <> 'DRPONG'").update();
	}

	@Test
	void theAdminSeesEveryCategoryAndAddsKeywordsToThem() throws Exception {
		add("IPHONE", " iPhone ", "GADGET").andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("IPHONE")).andExpect(jsonPath("$.name").value("iPhone"));

		mvc.perform(get("/api/admin/keywords").with(ADMIN))
				.andExpect(jsonPath("$[*].code", contains("BEAUTY", "GADGET", "HOME", "FOOD")))
				.andExpect(jsonPath("$[0].name").value("สกินแคร์และความงาม"))
				.andExpect(jsonPath("$[0].keywords[*].name", contains("Dr. PONG")))
				.andExpect(jsonPath("$[1].keywords[*].code", contains("IPHONE")))
				.andExpect(jsonPath("$[2].keywords", empty()));
	}

	@Test
	void theLatestImportOfEveryKeywordIsListedHoweverManyCameAfterIt() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY").andExpect(status().isOk());
		add("IPHONE", "iPhone", "GADGET").andExpect(status().isOk());
		jdbc.sql("""
				INSERT INTO import_batch (category_code, source_files, row_count, inserted_count, price_changed_count,
				                          unchanged_count, not_in_latest_count, new_type_count)
				SELECT CASE WHEN n <= 2 THEN 'EUCERIN' ELSE 'DRPONG' END, n || '.csv', n, 0, 0, 0, 0, 0
				FROM generate_series(1, 25) n""").update();

		mvc.perform(get("/api/admin/imports/latest").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[*].categoryCode", contains("DRPONG", "EUCERIN")))
				.andExpect(jsonPath("$[*].sourceFiles", contains("25.csv", "2.csv")))
				.andExpect(jsonPath("$[*].rowCount", contains(25, 2)));
		mvc.perform(get("/api/admin/imports/latest")).andExpect(status().isUnauthorized());
	}

	@Test
	void refusesAKeywordThatIsTakenMalformedOrWithoutACategory() throws Exception {
		add("DRPONG", "Other", "GADGET").andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail").value("มีคำค้นรหัส DRPONG แล้ว"));
		add("EUCERIN", "Eucerin", "NOPE").andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("ไม่พบหมวด NOPE"));
		add("eucerin", "Eucerin", "BEAUTY").andExpect(status().isBadRequest());
		add("EUCERIN", " ", "BEAUTY").andExpect(status().isBadRequest());

		assertThat(jdbc.sql("SELECT display_name FROM search_keyword").query(String.class).list())
				.containsExactly("Dr. PONG");
	}

	@Test
	void keywordsAreForTheAdminOnly() throws Exception {
		mvc.perform(get("/api/admin/keywords")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/keywords")).andExpect(status().isUnauthorized());
	}

	@Test
	void importingOneKeywordLeavesTheItemsOfAnotherAlone() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY");
		upload("DRPONG", csv().item(1, "100", "E001", "Serum").item(2, "50", "E002", "Cream"));

		upload("EUCERIN", csv().item(3, "200", "E001", "Serum")).andExpect(status().isOk())
				.andExpect(jsonPath("$.categoryCode").value("EUCERIN"))
				.andExpect(jsonPath("$.notInLatestCount").value(0))
				.andExpect(jsonPath("$.newTypeCount").value(1));

		assertThat(itemStatuses()).containsExactly("1:DRPONG:OK", "2:DRPONG:OK", "3:EUCERIN:OK");
	}

	@Test
	void anItemFoundByTwoKeywordsStaysWithTheFirstAndThePreviewSaysSo() throws Exception {
		add("CERAVE", "CeraVe", "BEAUTY");
		upload("DRPONG", csv().item(1, "100", "E001", "Set").item(2, "50", "E002", "Cream"));
		TestCsv second = csv().item(1, "90", "E001", "Set").item(3, "70", "E001", "Set");

		preview("CERAVE", second).andExpect(status().isOk())
				.andExpect(jsonPath("$.rowCount").value(2))
				.andExpect(jsonPath("$.insertedCount").value(1))
				.andExpect(jsonPath("$.skipped.length()").value(1))
				.andExpect(jsonPath("$.skipped[0].itemId").value(1))
				.andExpect(jsonPath("$.skipped[0].name").value("Dr.PONG Set"))
				.andExpect(jsonPath("$.skipped[0].keywordName").value("Dr. PONG"));
		upload("CERAVE", second).andExpect(status().isOk()).andExpect(jsonPath("$.insertedCount").value(1));

		assertThat(itemStatuses()).containsExactly("1:DRPONG:OK", "2:DRPONG:OK", "3:CERAVE:OK");
		assertThat(jdbc.sql("SELECT price FROM marketplace_product WHERE item_id = 1").query(Integer.class).list())
				.containsExactly(100);
		preview("DRPONG", csv().item(1, "100", "E001", "Set"))
				.andExpect(jsonPath("$.skipped.length()").value(0));
	}

	@Test
	void aFileWhoseItemsAllBelongElsewhereIsRefusedSoNothingGetsHidden() throws Exception {
		add("CERAVE", "CeraVe", "BEAUTY");
		TestCsv drpong = csv().item(1, "100", "E001", "Serum");
		upload("DRPONG", drpong);
		upload("CERAVE", csv().item(3, "70", "E001", "Set"));

		upload("CERAVE", drpong).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0]").value("สินค้าทุกแถวอยู่กับคำค้นอื่นแล้ว (Dr. PONG) ตรวจว่าเลือกคำค้นถูก"));

		assertThat(itemStatuses()).containsExactly("1:DRPONG:OK", "3:CERAVE:OK");
	}

	@Test
	void anItemCannotMoveToAGroupOfAnotherKeywordWhereTheNextImportsWouldHideIt() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY");
		upload("DRPONG", csv().item(1, "100", "E001", "Serum"));
		upload("EUCERIN", csv().item(2, "200", "E001", "Lotion").item(3, "300", "E002", "Cream"));

		move(2, "Serum").andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail").value("ย้ายข้ามคำค้นไม่ได้ เลือกกลุ่มที่อยู่ในคำค้นเดียวกับสินค้า"));
		assertThat(typeNameOf(2)).isEqualTo("Lotion");

		move(2, "Cream").andExpect(status().isOk());
		assertThat(typeNameOf(2)).isEqualTo("Cream");
	}

	@Test
	void anImportNeedsAKnownKeyword() throws Exception {
		TestCsv file = csv().item(1, "100", "E001", "Serum");
		upload("NOPE", file).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("ไม่พบคำค้น NOPE"));
		preview("NOPE", file).andExpect(status().isBadRequest());
		mvc.perform(multipart("/api/admin/imports").file(file.file()).with(ADMIN)).andExpect(status().isBadRequest());
	}

	@Test
	void theUserSiteListsOnlyCategoriesAndKeywordsWithVisibleItems() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY");
		add("IPHONE", "iPhone", "GADGET");
		mvc.perform(get("/api/categories")).andExpect(status().isOk()).andExpect(jsonPath("$", empty()));
		upload("DRPONG", csv().item(1, "100", "E001", "Serum"));
		upload("EUCERIN", csv().item(2, "1.0พัน", "E001", "Lotion"));

		mvc.perform(get("/api/categories"))
				.andExpect(jsonPath("$[*].code", contains("BEAUTY")))
				.andExpect(jsonPath("$[0].keywords[*].code", contains("DRPONG")));
	}

	@Test
	void groupsAreFilteredByCategoryAndByKeywordAndNameTheirCategory() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY");
		add("IPHONE", "iPhone", "GADGET");
		upload("DRPONG", csv().item(1, "100", "E001", "Serum"));
		upload("EUCERIN", csv().item(2, "200", "E001", "Lotion"));
		upload("IPHONE", csv().item(3, "300", "E001", "Case"));

		mvc.perform(get("/api/product-types").param("category", "BEAUTY"))
				.andExpect(jsonPath("$.total").value(2))
				.andExpect(jsonPath("$.items[*].name", contains("Lotion", "Serum")))
				.andExpect(jsonPath("$.items[0].categoryName").value("สกินแคร์และความงาม"));
		mvc.perform(get("/api/product-types").param("keyword", "EUCERIN"))
				.andExpect(jsonPath("$.items[*].name", contains("Lotion")));
		mvc.perform(get("/api/product-types").param("category", "GADGET").param("keyword", "EUCERIN"))
				.andExpect(jsonPath("$.total").value(0));
		mvc.perform(get("/api/product-types")).andExpect(jsonPath("$.total").value(3));
	}

	@Test
	void missingPicturesAreListedPerKeywordForItemsThatCanReachTheSite() throws Exception {
		add("EUCERIN", "Eucerin", "BEAUTY");
		upload("DRPONG", csv().item(1, "100", "E001", "A").item(2, "100", "E002", "B").item(3, "100", "E003", "C")
				.item(4, "1.0พัน", "E004", "D").item(5, "100", "E005", "E").item(6, "100", "E006", "F")
				.item(7, "100", "E007", "G").item(8, "100", "E008", "H"));
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/1' WHERE item_id = 1").update();
		jdbc.sql("INSERT INTO product_image (item_id, format, byte_size) VALUES (2, 'PNG', 1)").update();
		setStatus(5, "TEST");
		setStatus(6, "OUT_OF_STOCK");
		setStatus(7, "NOT_IN_LATEST");
		setStatus(8, "REVIEW");

		mvc.perform(get("/api/admin/missing-images").with(ADMIN)).andExpect(status().isOk())
				.andExpect(jsonPath("$[*].code", contains("DRPONG", "EUCERIN")))
				.andExpect(jsonPath("$[0].name").value("Dr. PONG"))
				.andExpect(jsonPath("$[0].totalCount").value(5))
				.andExpect(jsonPath("$[0].missingItemIds", contains("3", "4", "8")))
				.andExpect(jsonPath("$[1].totalCount").value(0))
				.andExpect(jsonPath("$[1].missingItemIds", empty()));
		mvc.perform(get("/api/admin/missing-images")).andExpect(status().isUnauthorized());
	}

	private ResultActions move(long itemId, String typeName) throws Exception {
		String code = jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
		return mvc.perform(post("/api/admin/products/{itemId}/move", itemId).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON).content("{\"productTypeCode\": \"" + code + "\"}"));
	}

	private String typeNameOf(long itemId) {
		return jdbc.sql("""
				SELECT t.type_name FROM marketplace_product p JOIN product_type t USING (product_type_id)
				WHERE p.item_id = ?""").param(itemId).query(String.class).single();
	}

	private void setStatus(long itemId, String status) {
		jdbc.sql("UPDATE marketplace_product SET status = ? WHERE item_id = ?").params(status, itemId).update();
	}

	private List<String> itemStatuses() {
		return jdbc.sql("""
				SELECT p.item_id || ':' || t.category_code || ':' || p.status
				FROM marketplace_product p JOIN product_type t USING (product_type_id)
				WHERE p.active_flag = 'Y' ORDER BY p.item_id""").query(String.class).list();
	}

	private ResultActions add(String code, String name, String category) throws Exception {
		return mvc.perform(post("/api/admin/keywords").with(ADMIN).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"code": "%s", "name": "%s", "categoryCode": "%s"}""".formatted(code, name, category)));
	}

	private ResultActions upload(String keyword, TestCsv csv) throws Exception {
		return mvc.perform(multipart("/api/admin/imports").file(csv.file()).param("category", keyword).with(ADMIN));
	}

	private ResultActions preview(String keyword, TestCsv csv) throws Exception {
		return mvc.perform(multipart("/api/admin/imports/preview").file(csv.file()).param("category", keyword)
				.with(ADMIN));
	}

}
