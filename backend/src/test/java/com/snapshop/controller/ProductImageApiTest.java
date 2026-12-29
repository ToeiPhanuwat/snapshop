package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.endsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestImages;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Comparator;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.postgresql.util.PSQLException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@IntegrationTest
class ProductImageApiTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");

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

	/** Serum sold by two shops (both on the user site); neither has a feed picture. */
	@BeforeEach
	void catalogWithoutPictures() throws Exception {
		jdbc.sql("TRUNCATE marketplace_product, product_type, import_batch, product_image RESTART IDENTITY CASCADE").update();
		try (Stream<Path> files = Files.walk(imageDir)) {
			files.sorted(Comparator.reverseOrder()).filter(p -> !p.equals(imageDir)).forEach(p -> p.toFile().delete());
		}
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").with(ADMIN).file(csv()
						.item(1, "Dr.PONG Serum 15ml", "100", "Shop A", "E001", "Dr.PONG Serum")
						.item(2, "Dr.PONG Serum 16ml", "120", "Shop B", "E001", "Dr.PONG Serum")
						.file()))
				.andExpect(status().isOk());
	}

	/** Other test classes share the database and do not know about uploaded pictures. */
	@AfterEach
	void forgetUploads() {
		jdbc.sql("TRUNCATE product_image").update();
	}

	@Test
	void uploadIsStoredUnderTheItemIdAndShownOnTheUserSite() throws Exception {
		upload(1, TestImages.JPEG)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.itemId").value(1))
				.andExpect(jsonPath("$.shopName").value("Shop A"))
				.andExpect(jsonPath("$.uploadedImageUrl").value("/product-images/1?v=1"))
				.andExpect(jsonPath("$.feedImageUrl").isEmpty());

		assertThat(imageDir.resolve("1-1.jpg")).hasBinaryContent(TestImages.JPEG);
		mvc.perform(get("/api/product-images/{itemId}", 1))
				.andExpect(status().isOk())
				.andExpect(header().string("Content-Type", "image/jpeg"))
				.andExpect(content().bytes(TestImages.JPEG));
		mvc.perform(get("/api/product-types"))
				.andExpect(jsonPath("$.items[0].image.url").value("/product-images/1?v=1"))
				.andExpect(jsonPath("$.items[0].image.shopName").value("Shop A"));
		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(jsonPath("$.product.imageUrl").value("/product-images/1?v=1"));
	}

	@Test
	void uploadingAgainReplacesThePictureAndChangesItsLink() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());

		upload(1, TestImages.PNG)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.uploadedImageUrl").value("/product-images/1?v=2"));

		assertThat(imageDir.resolve("1-2.png")).hasBinaryContent(TestImages.PNG);
		try (Stream<Path> files = Files.list(imageDir)) {
			assertThat(files).as("no half-written files left behind").containsExactly(imageDir.resolve("1-2.png"));
		}
		mvc.perform(get("/api/product-images/{itemId}", 1))
				.andExpect(header().string("Content-Type", "image/png"))
				.andExpect(content().bytes(TestImages.PNG));
	}

	@Test
	void uploadClearsFilesOfTheItemLeftBehindByAnEarlierCrash() throws Exception {
		for (String left : new String[] {"1.png", "1-1.webp", "1-7.jpg", "2.png", "11-1.png", "notes.txt"}) {
			Files.write(imageDir.resolve(left), TestImages.PNG);
		}

		upload(1, TestImages.JPEG).andExpect(status().isOk());

		try (Stream<Path> files = Files.list(imageDir)) {
			assertThat(files.map(file -> file.getFileName().toString()))
					.as("only the new file of item 1 is kept; everything else is untouched")
					.containsExactlyInAnyOrder("1-1.jpg", "2.png", "11-1.png", "notes.txt");
		}
	}

	@Test
	void anUploadThatIsNotRecordedLeavesTheOldPictureInUse() throws Exception {
		byte[] newPicture = Arrays.copyOf(TestImages.JPEG, TestImages.JPEG.length + 1);
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		borrow(2, 1);
		jdbc.sql("ALTER TABLE product_image ADD CONSTRAINT test_refuses CHECK (byte_size <> " + newPicture.length
				+ ")").update();
		try {
			assertThatThrownBy(() -> upload(1, newPicture)).hasRootCauseInstanceOf(PSQLException.class);
		} finally {
			jdbc.sql("ALTER TABLE product_image DROP CONSTRAINT test_refuses").update();
		}

		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(content().bytes(TestImages.JPEG));
		mvc.perform(get("/api/products/{itemId}", 2))
				.andExpect(jsonPath("$.product.imageUrl").value("/product-images/1?v=1"));

		upload(1, newPicture).andExpect(jsonPath("$.uploadedImageUrl").value("/product-images/1?v=2"));

		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(content().bytes(newPicture));
		try (Stream<Path> files = Files.list(imageDir)) {
			assertThat(files).containsExactly(imageDir.resolve("1-2.jpg"));
		}
	}

	@Test
	void aPictureStoredBeforeFileNamesHadAVersionIsStillUsed() throws Exception {
		jdbc.sql("INSERT INTO product_image (item_id, format, byte_size, version) VALUES (1, 'PNG', 9, 3)").update();
		Files.write(imageDir.resolve("1.png"), TestImages.PNG);

		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(content().bytes(TestImages.PNG));
		mvc.perform(get("/api/admin/image-reviews").with(ADMIN))
				.andExpect(jsonPath("$[0].pictures[0].url").value("/product-images/1?v=3"));

		upload(1, TestImages.JPEG).andExpect(jsonPath("$.uploadedImageUrl").value("/product-images/1?v=4"));

		try (Stream<Path> files = Files.list(imageDir)) {
			assertThat(files).containsExactly(imageDir.resolve("1-4.jpg"));
		}
	}

	@Test
	void aFolderThatCannotBeWrittenIsReportedInWordsAndRecordsNothing() throws Exception {
		Files.createDirectories(imageDir.resolve("1-1.jpg").resolve("blocker"));

		upload(1, TestImages.JPEG)
				.andExpect(status().isInternalServerError())
				.andExpect(jsonPath("$.detail", endsWith("รีสตาร์ต backend แล้วลองใหม่")));

		assertThat(jdbc.sql("SELECT count(*) FROM product_image").query(Long.class).single()).isZero();
	}

	@Test
	void aRecordedPictureWhoseFileIsGoneIsNotFound() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		Files.delete(imageDir.resolve("1-1.jpg"));

		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(status().isNotFound());
	}

	@Test
	void feedPictureComesBeforeTheUploadedOne() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-1' WHERE item_id = 1").update();

		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(jsonPath("$.product.imageUrl").value("https://cf/feed-1"));
		mvc.perform(get("/api/admin/product-images").param("itemIds", "1").with(ADMIN))
				.andExpect(jsonPath("$[0].feedImageUrl").value("https://cf/feed-1"))
				.andExpect(jsonPath("$[0].uploadedImageUrl").value("/product-images/1?v=1"));
	}

	@Test
	void anItemThatBorrowsAPictureShowsItEverywhereAnUploadedOneShows() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		upload(1, TestImages.PNG).andExpect(status().isOk());
		borrow(2, 1);

		mvc.perform(get("/api/products/{itemId}", 2))
				.andExpect(jsonPath("$.product.imageUrl").value("/product-images/1?v=2"));
		mvc.perform(get("/api/admin/products").with(ADMIN))
				.andExpect(jsonPath("$.items[*].imageUrl", contains("/product-images/1?v=2", "/product-images/1?v=2")));
		mvc.perform(get("/api/admin/product-images").param("itemIds", "2").with(ADMIN))
				.andExpect(jsonPath("$[0].uploadedImageUrl").value("/product-images/1?v=2"));
		mvc.perform(get("/api/admin/missing-images").with(ADMIN))
				.andExpect(jsonPath("$[0].code").value("DRPONG"))
				.andExpect(jsonPath("$[0].totalCount").value(2))
				.andExpect(jsonPath("$[0].missingItemIds").isEmpty());
	}

	@Test
	void feedPictureComesBeforeTheBorrowedOne() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		borrow(2, 1);
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-2' WHERE item_id = 2").update();

		mvc.perform(get("/api/products/{itemId}", 2))
				.andExpect(jsonPath("$.product.imageUrl").value("https://cf/feed-2"));
	}

	@Test
	void anItemThatNoLongerBorrowsHasNoPicture() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		borrow(2, 1);
		jdbc.sql("UPDATE product_image SET source_item_id = NULL WHERE item_id = 2").update();

		mvc.perform(get("/api/products/{itemId}", 2)).andExpect(jsonPath("$.product.imageUrl").isEmpty());
		mvc.perform(get("/api/products/{itemId}", 1))
				.andExpect(jsonPath("$.product.imageUrl").value("/product-images/1?v=1"));
	}

	@Test
	void theDatabaseRefusesPictureRowsThatMakeNoSense() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		upload(2, TestImages.JPEG).andExpect(status().isOk());

		assertRefused("UPDATE product_image SET source_item_id = 1 WHERE item_id = 2", "own file and a borrowed one");
		assertRefused("UPDATE product_image SET byte_size = NULL WHERE item_id = 2", "a file without its size");
		assertRefused("INSERT INTO product_image (item_id, source_item_id) VALUES (3, 3)", "borrowing from itself");
		assertRefused("INSERT INTO product_image (item_id, source_item_id) VALUES (3, 999)", "a source without a row");
	}

	@Test
	void adminListShowsThePictureTheUserSiteShows() throws Exception {
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		upload(2, TestImages.PNG).andExpect(status().isOk());
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-1' WHERE item_id = 1").update();

		mvc.perform(get("/api/admin/products").with(ADMIN))
				.andExpect(jsonPath("$.items[*].itemId", contains(1, 2)))
				.andExpect(jsonPath("$.items[*].imageUrl", contains("https://cf/feed-1", "/product-images/2?v=1")));
	}

	@Test
	void lookupListsOnlyItemsInTheSystem() throws Exception {
		upload(2, TestImages.WEBP).andExpect(status().isOk());
		jdbc.sql("UPDATE marketplace_product SET image_url = 'https://cf/feed-2' WHERE item_id = 2").update();

		mvc.perform(get("/api/admin/product-images").param("itemIds", "2", "999", "1").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[*].itemId", contains(1, 2)))
				.andExpect(jsonPath("$[0].displayName").value("Dr.PONG Serum 15ml"))
				.andExpect(jsonPath("$[0].shopName").value("Shop A"))
				.andExpect(jsonPath("$[0].typeName").value("Dr.PONG Serum"))
				.andExpect(jsonPath("$[0].feedImageUrl").isEmpty())
				.andExpect(jsonPath("$[0].uploadedImageUrl").isEmpty())
				.andExpect(jsonPath("$[1].feedImageUrl").value("https://cf/feed-2"))
				.andExpect(jsonPath("$[1].uploadedImageUrl", endsWith("?v=1")));
		mvc.perform(get("/api/admin/product-images").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void refusesUnknownItemsAndFilesThatAreNotPictures() throws Exception {
		upload(999, TestImages.JPEG)
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("ไม่พบรหัสสินค้า 999 ในระบบ"));
		upload(1, "GIF89a".getBytes())
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("รองรับเฉพาะไฟล์รูป JPG, PNG, WEBP"));
		upload(1, new byte[5 * 1024 * 1024 + 1])
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("ไฟล์ใหญ่เกิน 5MB"));

		assertThat(jdbc.sql("SELECT count(*) FROM product_image").query(Long.class).single()).isZero();
		try (Stream<Path> files = Files.list(imageDir)) {
			assertThat(files).isEmpty();
		}
		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(status().isNotFound());
	}

	@Test
	void uploadNeedsTheAdminButViewingDoesNot() throws Exception {
		mvc.perform(multipart(HttpMethod.PUT, "/api/admin/product-images/{itemId}", 1).file(file(TestImages.JPEG)))
				.andExpect(status().isUnauthorized());
		upload(1, TestImages.JPEG).andExpect(status().isOk());
		mvc.perform(get("/api/product-images/{itemId}", 1)).andExpect(status().isOk());
	}

	private void borrow(long itemId, long sourceItemId) {
		jdbc.sql("INSERT INTO product_image (item_id, source_item_id) VALUES (:itemId, :sourceItemId)")
				.param("itemId", itemId).param("sourceItemId", sourceItemId).update();
	}

	private void assertRefused(String sql, String why) {
		assertThatThrownBy(() -> jdbc.sql(sql).update()).as(why).isInstanceOf(DataIntegrityViolationException.class);
	}

	private ResultActions upload(long itemId, byte[] bytes) throws Exception {
		return mvc.perform(multipart(HttpMethod.PUT, "/api/admin/product-images/{itemId}", itemId)
				.file(file(bytes)).with(ADMIN));
	}

	private static MockMultipartFile file(byte[] bytes) {
		return new MockMultipartFile("file", "picture", "application/octet-stream", bytes);
	}

}
