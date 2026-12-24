package com.snapshop.controller;

import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * The admin's list of groups, on the catalog of {@link AdminRuleGroupApiTest} with "Aqua Gel x6" merged into
 * "Calmmea B5 Aqua Gel". On sale / visible per group: Aqua Gel 10 g 3/3, Aqua Gel 50 g 1/0, Aqua Gel x6 3/3,
 * Calmmea 4/3, CoQ10 2/2, CoQ10 30 mg 2/2, Other 2/2, Other cream 2/2. Calmmea, CoQ10 and Other are rule groups.
 */
@IntegrationTest
class AdminTypeListApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@BeforeEach
	void importCatalogAndMerge() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch RESTART IDENTITY CASCADE").update();
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(AdminRuleGroupApiTest.catalog().file()).with(ADMIN))
				.andExpect(status().isOk());
		mvc.perform(post("/api/admin/rule-groups/{code}/confirm", code("Calmmea B5 Aqua Gel")).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"mergeTypeCodes\":[\"" + code("Aqua Gel x6") + "\"]}"))
				.andExpect(status().isNoContent());
	}

	@Test
	void eachSearchFieldLooksOnlyInItsOwnColumn() throws Exception {
		found(types().param("name", "COQ"), "CoQ10", "CoQ10 30 mg");
		found(types().param("name", code("CoQ10")));
		found(types().param("code", " " + code("CoQ10").toLowerCase() + " "), "CoQ10");
		found(types().param("code", "PT0"));
		found(types().param("kind", "RULE"), "Calmmea B5 Aqua Gel", "CoQ10", "Other");
	}

	@Test
	void searchFieldsTogetherMustAllMatchAndEmptyOnesDoNotCount() throws Exception {
		found(types().param("name", "aqua").param("kind", "RULE"), "Calmmea B5 Aqua Gel");
		found(types().param("name", "aqua").param("code", code("CoQ10")));
		found(types().param("name", " ").param("code", "").param("kind", "").param("status", "").param("sort", ""),
				"Aqua Gel 10 g", "Aqua Gel 50 g", "Aqua Gel x6", "Calmmea B5 Aqua Gel", "CoQ10", "CoQ10 30 mg", "Other",
				"Other cream");
	}

	@Test
	void statusSaysWhetherTheUserSiteShowsTheGroup() throws Exception {
		found(types().param("status", "ON_SITE"), "Aqua Gel 10 g", "Calmmea B5 Aqua Gel", "CoQ10 30 mg", "Other cream");
		found(types().param("status", "HIDDEN"), "Aqua Gel 50 g", "CoQ10", "Other");
		found(types().param("status", "MERGED"), "Aqua Gel x6");
	}

	@Test
	void countsEveryStatusOfTheGroupsTheSearchFinds() throws Exception {
		mvc.perform(get("/api/admin/product-types/status-counts").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"ON_SITE\": 4, \"HIDDEN\": 3, \"MERGED\": 1}", JsonCompareMode.STRICT));
		// the counts are what each status would find, so the chosen status itself does not narrow them
		mvc.perform(get("/api/admin/product-types/status-counts").param("name", "coq").param("status", "ON_SITE").with(ADMIN))
				.andExpect(content().json("{\"ON_SITE\": 1, \"HIDDEN\": 1, \"MERGED\": 0}", JsonCompareMode.STRICT));
	}

	/** Groups with the same number stay in the order of their names, whichever way the numbers go. */
	@ParameterizedTest
	@CsvSource({
			"NAME_ASC, Aqua Gel 10 g|Aqua Gel 50 g|Aqua Gel x6|Calmmea B5 Aqua Gel|CoQ10|CoQ10 30 mg|Other|Other cream",
			"NAME_DESC, Other cream|Other|CoQ10 30 mg|CoQ10|Calmmea B5 Aqua Gel|Aqua Gel x6|Aqua Gel 50 g|Aqua Gel 10 g",
			"ACTIVE_ASC, Aqua Gel 50 g|CoQ10|CoQ10 30 mg|Other|Other cream|Aqua Gel 10 g|Aqua Gel x6|Calmmea B5 Aqua Gel",
			"ACTIVE_DESC, Calmmea B5 Aqua Gel|Aqua Gel 10 g|Aqua Gel x6|CoQ10|CoQ10 30 mg|Other|Other cream|Aqua Gel 50 g",
			"VISIBLE_ASC, Aqua Gel 50 g|CoQ10|CoQ10 30 mg|Other|Other cream|Aqua Gel 10 g|Aqua Gel x6|Calmmea B5 Aqua Gel",
			"VISIBLE_DESC, Aqua Gel 10 g|Aqua Gel x6|Calmmea B5 Aqua Gel|CoQ10|CoQ10 30 mg|Other|Other cream|Aqua Gel 50 g" })
	void sortsByTheChosenColumn(String sort, String names) throws Exception {
		found(types().param("sort", sort), names.split("\\|"));
	}

	@Test
	void namesAreInDictionaryOrderWhateverTheirCase() throws Exception {
		rename("CoQ10", "aqua gel 20 g");
		rename("Other", "ลิปมาสก์");
		rename("Other cream", "เจลอาบน้ำ");
		found(types(), "Aqua Gel 10 g", "aqua gel 20 g", "Aqua Gel 50 g", "Aqua Gel x6", "Calmmea B5 Aqua Gel", "CoQ10 30 mg",
				"เจลอาบน้ำ", "ลิปมาสก์");
	}

	@Test
	void pagesFollowTheOrder() throws Exception {
		mvc.perform(types().param("sort", "ACTIVE_DESC").param("size", "2").param("page", "1").with(ADMIN))
				.andExpect(jsonPath("$.total").value(8))
				.andExpect(jsonPath("$.items[*].name", is(List.of("Aqua Gel x6", "CoQ10"))));
	}

	@ParameterizedTest
	@CsvSource({ "sort, name", "status, OK", "kind, E" })
	void unknownChoiceIsABadRequest(String parameter, String value) throws Exception {
		mvc.perform(types().param(parameter, value).with(ADMIN)).andExpect(status().isBadRequest());
	}

	@Test
	void codeOfARuleGroupFindsTheItemsCountedInIt() throws Exception {
		mvc.perform(get("/api/admin/products").param("typeCode", code("Calmmea B5 Aqua Gel")).with(ADMIN))
				.andExpect(jsonPath("$.total").value(4))
				.andExpect(jsonPath("$.items[*].itemId", is(List.of(11, 16, 12, 13))))
				.andExpect(jsonPath("$.items[0].productTypeCode").value(code("Aqua Gel 10 g")));
		mvc.perform(get("/api/admin/products/status-counts").param("typeCode", code("Calmmea B5 Aqua Gel")).with(ADMIN))
				.andExpect(jsonPath("$.OK").value(3));
	}

	@Test
	void needsLogin() throws Exception {
		mvc.perform(types()).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/product-types/status-counts")).andExpect(status().isUnauthorized());
	}

	private static MockHttpServletRequestBuilder types() {
		return get("/api/admin/product-types");
	}

	/** The search finds exactly these groups, in this order. */
	private void found(MockHttpServletRequestBuilder search, String... names) throws Exception {
		mvc.perform(search.with(ADMIN)).andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(names.length))
				.andExpect(jsonPath("$.items[*].name", is(List.of(names))));
	}

	private void rename(String from, String to) {
		jdbc.sql("UPDATE product_type SET type_name = ? WHERE type_name = ?").params(to, from).update();
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE type_name = ?").param(typeName)
				.query(String.class).single();
	}

}
