package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import com.snapshop.TestImages;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import java.util.stream.LongStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * One uploaded picture for the same product of many branches.
 *
 * <p>The cushion NO.01 is sold by four branches (1-4) and NO.02 by two (11, 12), all in one rule group. Item 5 has
 * the name of NO.01 but no rule group, and the serum (21, 22) has none either.
 */
@IntegrationTest
class AdminImageReviewApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");
	static final String NO1 = "Cushion NO.01 15g";
	static final String NO2 = "Cushion NO.02 15g";
	static final String SERUM = "Serum 30ml";
	static final String RULE = "Dr.PONG Cushion";

	@TempDir
	static Path imageDir;

	@DynamicPropertySource
	static void imageDir(DynamicPropertyRegistry registry) {
		registry.add("snapshop.product-images.dir", () -> imageDir.toString());
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	TransactionTemplate transactions;

	@BeforeEach
	void branchesWithoutPictures() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch, product_image RESTART IDENTITY CASCADE").update();
		try (Stream<Path> files = Files.list(imageDir)) {
			files.forEach(file -> file.toFile().delete());
		}
		importBranches("100");
	}

	private void importBranches(String price) throws Exception {
		TestCsv csv = csv();
		for (long branch : new long[] {1, 2, 3, 4}) {
			csv.ruleItem(branch, price, "E001", NO1, "R001", RULE);
		}
		csv.ruleItem(11, price, "E002", NO2, "R001", RULE).ruleItem(12, price, "E002", NO2, "R001", RULE)
				.item(5, price, "E001", NO1)
				.item(21, price, "E003", SERUM).item(22, price, "E003", SERUM);
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv.file()).with(ADMIN)).andExpect(status().isOk());
		jdbc.sql("UPDATE marketplace_product SET status = 'OK' WHERE status = 'REVIEW'").update();
	}

	/** Other test classes share the database and do not know about uploaded pictures. */
	@AfterEach
	void forgetUploads() {
		jdbc.sql("TRUNCATE product_image").update();
	}

	@Test
	void anUploadedPictureIsOfferedToTheItemsOfTheSameNameAndRuleGroup() throws Exception {
		reviews().andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());

		upload(1, TestImages.JPEG);

		reviews().andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].typeCode").value(code(NO1)))
				.andExpect(jsonPath("$[0].typeName").value(NO1))
				.andExpect(jsonPath("$[0].ruleTypeName").value(RULE))
				.andExpect(jsonPath("$[0].pictures.length()").value(1))
				.andExpect(jsonPath("$[0].pictures[0].itemId").value(1))
				.andExpect(jsonPath("$[0].pictures[0].version").value(1))
				.andExpect(jsonPath("$[0].pictures[0].url").value("/product-images/1?v=1"))
				.andExpect(jsonPath("$[0].pictures[0].shopName").value("Shop 1"))
				.andExpect(jsonPath("$[0].items[*].itemId", contains(1, 2, 3, 4)))
				.andExpect(jsonPath("$[0].items[0].uploadedImageUrl").value("/product-images/1?v=1"))
				.andExpect(jsonPath("$[0].items[1].uploadedImageUrl").isEmpty())
				.andExpect(jsonPath("$[0].items[1].feedImageUrl").isEmpty())
				.andExpect(jsonPath("$[0].items[1].displayName").value("Dr.PONG " + NO1))
				.andExpect(jsonPath("$[0].items[1].shopName").value("Shop 2"))
				.andExpect(jsonPath("$[0].items[1].price").value(100))
				.andExpect(jsonPath("$[0].items[1].link").value("https://s.shopee.co.th/a2"));
	}

	@Test
	void itemsWithoutARuleGroupMatchEachOtherOnly() throws Exception {
		upload(21, TestImages.PNG);
		upload(5, TestImages.PNG);

		reviews().andExpect(jsonPath("$[*].typeName", contains(SERUM, NO1)))
				.andExpect(jsonPath("$[0].ruleTypeName").isEmpty())
				.andExpect(jsonPath("$[0].items[*].itemId", contains(21, 22)))
				.andExpect(jsonPath("$[1].ruleTypeName").isEmpty())
				.andExpect(jsonPath("$[1].items[*].itemId", contains(5)));

		confirm(21, 1, 22).andExpect(status().isNoContent());
		assertThat(pictures(21, 22)).isEqualTo("21:/product-images/21?v=1 22:/product-images/21?v=1");
	}

	@Test
	void theLargestGroupComesFirstAndKeepsItsPlaceOnceItemsHaveThePicture() throws Exception {
		upload(11, TestImages.PNG);
		upload(1, TestImages.PNG);

		reviews().andExpect(jsonPath("$[*].typeName", contains(NO1, NO2)));

		confirm(1, 1, 2, 3, 4).andExpect(status().isNoContent());

		reviews().andExpect(jsonPath("$[*].typeName", contains(NO1, NO2)));
	}

	@Test
	void confirmedItemsShowThePictureAndTheOthersStayWithout() throws Exception {
		upload(1, TestImages.JPEG);

		confirm(1, 1, 2, 3).andExpect(status().isNoContent());

		assertThat(pictures(1, 2, 3, 4, 5, 11)).isEqualTo("1:/product-images/1?v=1 2:/product-images/1?v=1 "
				+ "3:/product-images/1?v=1 4:null 5:null 11:null");
		assertThat(fileNames()).as("one file for all of them").isEqualTo("1-1.jpg");
		reviews().andExpect(jsonPath("$[0].items[1].uploadedImageUrl").value("/product-images/1?v=1"))
				.andExpect(jsonPath("$[0].items[3].uploadedImageUrl").isEmpty());
	}

	@Test
	void confirmingTwiceEndsInTheSameState() throws Exception {
		upload(1, TestImages.JPEG);

		confirm(1, 1, 2, 2).andExpect(status().isNoContent());
		confirm(1, 1, 2).andExpect(status().isNoContent());

		assertThat(pictures(1, 2)).isEqualTo("1:/product-images/1?v=1 2:/product-images/1?v=1");
	}

	@Test
	void countsTheGroupsThatHaveAPictureAndItemsWithoutOne() throws Exception {
		imageGroups(0);
		upload(1, TestImages.JPEG);
		upload(5, TestImages.JPEG);
		imageGroups(1);

		confirm(1, 1, 2, 3, 4).andExpect(status().isNoContent());

		imageGroups(0);
		reviews().andExpect(jsonPath("$[*].typeName", contains(NO1, NO1)));
	}

	@Test
	void refusesTheWholeRequestWhenOneItemIsNotInTheGroupOfThePicture() throws Exception {
		upload(1, TestImages.JPEG);

		for (long stranger : new long[] {11, 5, 21, 999, 1}) {
			confirm(1, 1, 2, stranger).andExpect(status().isConflict())
					.andExpect(jsonPath("$.detail").value("รูปหรือกลุ่มของสินค้าเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วตรวจใหม่"));
		}

		assertThat(pictures(2, 5, 11, 21)).isEqualTo("2:null 5:null 11:null 21:null");
	}

	@Test
	void refusesAPictureOtherThanTheOneTheAdminSaw() throws Exception {
		upload(1, TestImages.JPEG);
		upload(1, TestImages.PNG);

		confirm(1, 1, 2).andExpect(status().isConflict());
		confirm(3, 1, 2).andExpect(status().isConflict());

		assertThat(pictures(2)).isEqualTo("2:null");
	}

	@Test
	void refusesARequestWithoutItems() throws Exception {
		upload(1, TestImages.JPEG);

		confirm(1, 1).andExpect(status().isBadRequest());
		confirmSeeing(1, 1, "{\"recordedImageUrl\":null}").andExpect(status().isBadRequest());
	}

	@Test
	void aPictureUploadedForAnItemAfterTheAdminSawItWithoutIsKept() throws Exception {
		upload(1, TestImages.JPEG);
		upload(2, TestImages.PNG);

		confirmSeeing(1, 1, seen(2, null), seen(3, null)).andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail").value("รูปหรือกลุ่มของสินค้าเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วตรวจใหม่"));

		assertThat(pictures(2, 3)).isEqualTo("2:/product-images/2?v=1 3:null");
		mvc.perform(get("/api/product-images/{itemId}", 2)).andExpect(content().bytes(TestImages.PNG));
	}

	@Test
	void anotherPictureConfirmedAfterTheAdminSawTheItemIsKept() throws Exception {
		upload(1, TestImages.JPEG);
		upload(2, TestImages.PNG);
		confirm(2, 1, 3).andExpect(status().isNoContent());

		confirmSeeing(1, 1, seen(3, null)).andExpect(status().isConflict());

		assertThat(pictures(3)).isEqualTo("3:/product-images/2?v=1");
	}

	@Test
	void aPictureUploadedWhileTheConfirmationRunsIsKept() throws Exception {
		upload(1, TestImages.JPEG);

		assertThat(confirmDuring(() -> upload(2, TestImages.PNG).andExpect(status().isOk()))).isEqualTo(409);

		assertThat(pictures(2, 3)).isEqualTo("2:/product-images/2?v=1 3:null");
		mvc.perform(get("/api/product-images/{itemId}", 2)).andExpect(content().bytes(TestImages.PNG));
	}

	@Test
	void anItemMovedWhileTheConfirmationRunsDoesNotTakeThePictureAlong() throws Exception {
		upload(1, TestImages.JPEG);

		assertThat(confirmDuring(() -> move(2, NO2))).isEqualTo(409);

		assertThat(pictures(2, 3)).isEqualTo("2:null 3:null");
	}

	@Test
	void theSameRequestSentAgainIsNoChangeOfMind() throws Exception {
		upload(1, TestImages.JPEG);

		confirmSeeing(1, 1, seen(2, null)).andExpect(status().isNoContent());
		confirmSeeing(1, 1, seen(2, null)).andExpect(status().isNoContent());

		assertThat(pictures(2)).isEqualTo("2:/product-images/1?v=1");
	}

	@Test
	void saysHowManyOtherItemsShowEachPicture() throws Exception {
		upload(1, TestImages.JPEG);
		upload(2, TestImages.PNG);
		confirm(2, 1, 3, 4).andExpect(status().isNoContent());

		reviews().andExpect(jsonPath("$[0].pictures[*].sharedCount", contains(0, 2)));

		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-4' WHERE item_id = 4").update();

		reviews().andExpect(jsonPath("$[0].pictures[*].sharedCount", contains(0, 1)));
	}

	@Test
	void aPictureFolderThatCannotBeReadHidesOnlyTheCountOfPictures() throws Exception {
		jdbc.sql("UPDATE marketplace_product SET status = 'REVIEW' WHERE item_id = 5").update();
		Files.delete(imageDir);
		Files.createFile(imageDir);
		try {
			mvc.perform(get("/api/admin/review-counts").with(ADMIN)).andExpect(status().isOk())
					.andExpect(jsonPath("$.items").value(1))
					.andExpect(jsonPath("$.imageGroups").isEmpty());
			reviews().andExpect(status().isInternalServerError());
		} finally {
			Files.delete(imageDir);
			Files.createDirectory(imageDir);
		}
	}

	@Test
	void aNewUploadForTheOwnerSendsTheItemsThatUsedThePictureBackToReview() throws Exception {
		upload(1, TestImages.JPEG);
		target(1).andExpect(jsonPath("$[0].sharedCount").value(0));
		confirm(1, 1, 2, 3).andExpect(status().isNoContent());
		target(1).andExpect(jsonPath("$[0].sharedCount").value(2));
		target(2).andExpect(jsonPath("$[0].sharedCount").value(0));
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-3' WHERE item_id = 3").update();
		target(1).andExpect(jsonPath("$[0].sharedCount").value(1));
		jdbc.sql("UPDATE marketplace_product SET image_url = NULL WHERE item_id = 3").update();

		upload(1, TestImages.PNG).andExpect(jsonPath("$.sharedCount").value(0));

		assertThat(pictures(1, 2, 3)).isEqualTo("1:/product-images/1?v=2 2:null 3:null");
		imageGroups(1);
		confirm(1, 2, 2, 3).andExpect(status().isNoContent());
		assertThat(pictures(2, 3)).isEqualTo("2:/product-images/1?v=2 3:/product-images/1?v=2");
	}

	@Test
	void anItemsOwnUploadReplacesThePictureItUsed() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2, 3).andExpect(status().isNoContent());

		upload(2, TestImages.PNG).andExpect(status().isOk());

		assertThat(pictures(1, 2, 3)).isEqualTo("1:/product-images/1?v=1 2:/product-images/2?v=2 3:/product-images/1?v=1");
		reviews().andExpect(jsonPath("$[0].pictures[*].itemId", contains(1, 2)))
				.andExpect(jsonPath("$[0].items[*].uploadedImageUrl", contains("/product-images/1?v=1",
						"/product-images/2?v=2", "/product-images/1?v=1", null)));
	}

	@Test
	void anItemSwitchedToAnotherPictureGivesUpItsOwnFile() throws Exception {
		upload(1, TestImages.JPEG);
		upload(2, TestImages.PNG);
		confirm(2, 1, 3).andExpect(status().isNoContent());

		confirm(1, 1, 2).andExpect(status().isNoContent());

		assertThat(pictures(2, 3)).as("3 used the picture that is gone, and nobody confirmed the new one for it")
				.isEqualTo("2:/product-images/1?v=1 3:null");
		assertThat(fileNames()).isEqualTo("1-1.jpg");
		mvc.perform(get("/api/product-images/{itemId}", 2)).andExpect(status().isNotFound());
		upload(2, TestImages.WEBP);
		assertThat(pictures(2)).as("a link no browser has seen").isEqualTo("2:/product-images/2?v=2");
	}

	@Test
	void aPictureWhoseFileIsGoneCountsAsNone() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2).andExpect(status().isNoContent());
		upload(3, TestImages.JPEG);
		Files.delete(imageDir.resolve("1-1.jpg"));

		reviews().andExpect(jsonPath("$[0].pictures[*].itemId", contains(3)))
				.andExpect(jsonPath("$[0].items[*].uploadedImageUrl",
						contains(null, null, "/product-images/3?v=1", null)))
				.andExpect(jsonPath("$[0].items[*].recordedImageUrl", contains("/product-images/1?v=1",
						"/product-images/1?v=1", "/product-images/3?v=1", null)));
		confirm(1, 1, 4).andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail", startsWith("ไม่พบไฟล์ของรูปนี้")));

		confirm(3, 1, 2).andExpect(status().isNoContent());
		assertThat(pictures(2)).isEqualTo("2:/product-images/3?v=1");

		Files.delete(imageDir.resolve("3-1.jpg"));

		reviews().andExpect(jsonPath("$").isEmpty());
		imageGroups(0);
	}

	@Test
	void itemsTheSiteWillNotShowAreLeftOutButTheirPictureCanStillBeUsed() throws Exception {
		upload(1, TestImages.JPEG);
		setStatus(1, "OUT_OF_STOCK");
		setStatus(2, "TEST");
		setStatus(3, "NOT_IN_LATEST");

		reviews().andExpect(jsonPath("$[0].pictures[0].shopName").value("Shop 1"))
				.andExpect(jsonPath("$[0].items[*].itemId", contains(4)));
		confirm(1, 1, 3).andExpect(status().isConflict());

		mvc.perform(post("/api/admin/products/{itemId}/deactivate", 1).with(ADMIN)).andExpect(status().isNoContent());

		confirm(1, 1, 4).andExpect(status().isNoContent());
		assertThat(pictures(4)).isEqualTo("4:/product-images/1?v=1");
	}

	@Test
	void aNewPriceKeepsThePictureAndTheGroup() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2).andExpect(status().isNoContent());

		importBranches("90");

		assertThat(pictures(1, 2)).isEqualTo("1:/product-images/1?v=1 2:/product-images/1?v=1");
		reviews().andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].pictures.length()").value(1))
				.andExpect(jsonPath("$[0].items[*].itemId", contains(1, 2, 3, 4)));
	}

	@Test
	void anItemMovedToAnotherGroupGivesUpTheSharedPictureAndWaitsForReview() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2, 3).andExpect(status().isNoContent());
		upload(11, TestImages.JPEG);

		move(2, NO2).andExpect(jsonPath("$.imageUrl").isEmpty());

		assertThat(pictures(1, 2, 3)).isEqualTo("1:/product-images/1?v=1 2:null 3:/product-images/1?v=1");
		reviews().andExpect(jsonPath("$[?(@.typeName == '" + NO2 + "')].pictures[*].itemId", contains(11)))
				.andExpect(jsonPath("$[?(@.typeName == '" + NO2 + "')].items[*].itemId", contains(2, 11, 12)))
				.andExpect(jsonPath("$[?(@.typeName == '" + NO2 + "')].items[*].uploadedImageUrl",
						contains(null, "/product-images/11?v=1", null)));
	}

	@Test
	void anItemKeptInItsGroupKeepsTheSharedPicture() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2).andExpect(status().isNoContent());

		move(2, NO1).andExpect(jsonPath("$.imageUrl").value("/product-images/1?v=1"));
	}

	@Test
	void anItemMovedToAnotherGroupKeepsThePictureUploadedForIt() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2).andExpect(status().isNoContent());

		move(1, NO2).andExpect(jsonPath("$.imageUrl").value("/product-images/1?v=1"));

		assertThat(pictures(2)).as("confirmed for this product, whatever the owner turned out to be")
				.isEqualTo("2:/product-images/1?v=1");
	}

	@Test
	void anItemWithAFeedPictureDoesNotWait() throws Exception {
		upload(1, TestImages.JPEG);
		confirm(1, 1, 2, 3).andExpect(status().isNoContent());
		imageGroups(1);

		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-4' WHERE item_id = 4").update();

		reviews().andExpect(jsonPath("$[0].items[3].feedImageUrl").value("https://cf/feed-4"));
		imageGroups(0);
	}

	@Test
	void needsAdminLogin() throws Exception {
		mvc.perform(get("/api/admin/image-reviews")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/image-reviews/confirm").contentType(MediaType.APPLICATION_JSON)
				.content("{\"pictureItemId\":1,\"version\":1,\"items\":[{\"itemId\":2}]}")).andExpect(status().isUnauthorized());
	}

	private ResultActions reviews() throws Exception {
		return mvc.perform(get("/api/admin/image-reviews").with(ADMIN));
	}

	/** Confirms from a page that was loaded just now. */
	private ResultActions confirm(long pictureItemId, int version, long... itemIds) throws Exception {
		return confirmSeeing(pictureItemId, version, LongStream.of(itemIds).mapToObj(id -> seen(id,
				jdbc.sql("SELECT url FROM uploaded_image WHERE item_id = ?").param(id).query(String.class).optional()
						.orElse(null))).toArray(String[]::new));
	}

	private ResultActions confirmSeeing(long pictureItemId, int version, String... items) throws Exception {
		return mvc.perform(post("/api/admin/image-reviews/confirm").with(ADMIN).contentType(MediaType.APPLICATION_JSON)
				.content("{\"pictureItemId\":%d,\"version\":%d,\"items\":[%s]}".formatted(pictureItemId, version,
						String.join(",", items))));
	}

	/**
	 * Confirms the picture of item 1 for items 2 and 3, seen without one, while the change is made but not yet saved.
	 *
	 * @return the status of the confirmation
	 */
	private int confirmDuring(Callable<?> change) throws Exception {
		try (ExecutorService otherTab = Executors.newSingleThreadExecutor()) {
			return transactions.execute(transaction -> {
				try {
					change.call();
					Future<Integer> confirmation = otherTab.submit(() -> confirmSeeing(1, 1, seen(2, null), seen(3, null))
							.andReturn().getResponse().getStatus());
					await().until(() -> confirmation.isDone() || waitsForALock());
					return confirmation;
				} catch (Exception e) {
					throw new IllegalStateException(e);
				}
			}).get(10, TimeUnit.SECONDS);
		}
	}

	private boolean waitsForALock() {
		return jdbc.sql("SELECT count(*) > 0 FROM pg_stat_activity WHERE datname = current_database() "
				+ "AND wait_event_type = 'Lock'").query(Boolean.class).single();
	}

	private static String seen(long itemId, String recordedImageUrl) {
		return "{\"itemId\":%d,\"recordedImageUrl\":%s}".formatted(itemId,
				recordedImageUrl == null ? "null" : '"' + recordedImageUrl + '"');
	}

	private ResultActions move(long itemId, String typeName) throws Exception {
		return mvc.perform(post("/api/admin/products/{itemId}/move", itemId).with(ADMIN)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"productTypeCode\":\"" + code(typeName) + "\"}")).andExpect(status().isOk());
	}

	private ResultActions upload(long itemId, byte[] bytes) throws Exception {
		return mvc.perform(multipart(HttpMethod.PUT, "/api/admin/product-images/{itemId}", itemId)
				.file(new MockMultipartFile("file", "picture", "application/octet-stream", bytes)).with(ADMIN));
	}

	private ResultActions target(long itemId) throws Exception {
		return mvc.perform(get("/api/admin/product-images").param("itemIds", Long.toString(itemId)).with(ADMIN));
	}

	private void imageGroups(int expected) throws Exception {
		mvc.perform(get("/api/admin/review-counts").with(ADMIN)).andExpect(jsonPath("$.imageGroups").value(expected));
	}

	private String code(String typeName) {
		return jdbc.sql("SELECT product_type_code FROM product_type WHERE kind = 'NAME' AND type_name = ?")
				.param(typeName).query(String.class).single();
	}

	private void setStatus(long itemId, String status) {
		jdbc.sql("UPDATE marketplace_product SET status = ? WHERE active_flag = 'Y' AND item_id = ?")
				.param(status).param(itemId).update();
	}

	/** The picture the user site shows for each item. */
	private String pictures(long... itemIds) {
		return LongStream.of(itemIds).mapToObj(id -> id + ":" + jdbc.sql(
				"SELECT coalesce(shown_image_url, 'null') FROM public_product WHERE item_id = ?").param(id)
				.query(String.class).single()).collect(Collectors.joining(" "));
	}

	private static String fileNames() throws IOException {
		try (Stream<Path> files = Files.list(imageDir)) {
			return files.map(file -> file.getFileName().toString()).sorted().collect(Collectors.joining(" "));
		}
	}

}
