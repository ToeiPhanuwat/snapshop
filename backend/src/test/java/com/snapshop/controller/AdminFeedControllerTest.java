package com.snapshop.controller;

import static com.snapshop.TestCsv.csv;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.snapshop.IntegrationTest;
import com.snapshop.TestCsv;
import com.snapshop.service.feed.FeedClient;
import com.snapshop.service.feed.FeedDownload;
import com.snapshop.service.feed.FeedHousekeeping;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** The admin's three feed buttons, driven over HTTP. Shopee's side is a stand-in that writes a small file. */
@IntegrationTest
@TestPropertySource(properties = {"snapshop.feed.url=http://feed.invalid/feed.csv",
		"snapshop.feed.dir=target/test-feed-cache/admin-feed"})
class AdminFeedControllerTest {

	static final RequestPostProcessor ADMIN = httpBasic("test-admin", "test-admin-password");
	static final String HEADER = "title,itemid,shopid,price,sale_price,stock,item_rating,shop_rating,"
			+ "is_official_shop,is_preferred_shop,image_link\n";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	FeedHousekeeping housekeeping;

	@MockitoBean
	FeedClient client;

	@Value("${snapshop.feed.dir}")
	Path dir;

	CountDownLatch release = new CountDownLatch(0);

	@BeforeEach
	void emptyDatabaseAndFolder() throws IOException {
		jdbc.sql("""
				TRUNCATE feed_file, feed_sync_run, marketplace_product, product_type, import_batch
				RESTART IDENTITY CASCADE""").update();
		Files.createDirectories(dir);
		for (Path file : files()) {
			Files.delete(file);
		}
	}

	@AfterEach
	void letTheJobFinish() throws Exception {
		release.countDown();
		waitForJobs();
	}

	@Test
	void importOnlyNotesWhatTheFeedHasToSupply() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum").item(2, "100", "E001", "Serum").item(3, "1.0พัน", "E001", "Serum"));

		assertThat(needs()).containsExactly("1:EXTRAS", "2:EXTRAS", "3:PRICE");
		verify(client, never()).download(any());
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.waitingCount").value(3))
				.andExpect(jsonPath("$.running").value(nullValue()))
				.andExpect(jsonPath("$.file").value(nullValue()))
				.andExpect(jsonPath("$.loadRefusal").value(nullValue()))
				.andExpect(jsonPath("$.checkRefusal").value(containsString("ยังไม่มีไฟล์")));
	}

	@Test
	void loadingKeepsTheFileForSixHoursAndChangesNoProduct() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum"));
		feedHas(line(1, "90"));

		load().andExpect(status().isAccepted());
		waitForJobs();

		assertThat(files()).extracting(p -> p.getFileName().toString()).containsExactly("feed-1.csv");
		assertThat(needs()).containsExactly("1:EXTRAS");
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.file.sizeBytes").value((int) Files.size(dir.resolve("feed-1.csv"))))
				.andExpect(jsonPath("$.lastLoad.outcome").value("DONE"))
				.andExpect(jsonPath("$.checkableCount").value(1))
				.andExpect(jsonPath("$.checkRefusal").value(nullValue()));
		assertThat(keptFor()).isEqualTo(Duration.ofHours(6));
		load().andExpect(status().isConflict());
		verify(client, times(1)).download(any());
	}

	@Test
	void checkingFillsWhatWaitsAndLeavesMissingItemsForTheNextFile() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum").item(2, "1.0พัน", "E001", "Serum").item(3, "50", "E001", "Serum"));
		loadFeed(line(1, "90") + line(2, "79"));

		check().andExpect(status().isAccepted());
		waitForJobs();

		assertThat(price(1)).as("a price from the import file stays").isEqualByComparingTo("100");
		assertThat(price(2)).isEqualByComparingTo("79");
		assertThat(text("SELECT status FROM marketplace_product WHERE item_id = 2")).isEqualTo("OK");
		assertThat(text("SELECT shop_type FROM marketplace_product WHERE item_id = 1")).isEqualTo("MALL");
		assertThat(needs()).containsExactly("3:EXTRAS");
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.waitingCount").value(1))
				.andExpect(jsonPath("$.checkableCount").value(0))
				.andExpect(jsonPath("$.checks[0].outcome").value("DONE"))
				.andExpect(jsonPath("$.checks[0].requestedCount").value(3))
				.andExpect(jsonPath("$.checks[0].foundCount").value(2));
		check().andExpect(status().isConflict());

		deleteFile().andExpect(status().isNoContent());
		loadFeed(line(3, "50"));
		check().andExpect(status().isAccepted());
		waitForJobs();
		assertThat(needs()).isEmpty();
	}

	@Test
	void anAbbreviatedItemThatHasAPriceGetsANewPriceVersionFromTheButton() throws Exception {
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));
		loadFeed(line(1, "79"));
		checkAndWait();
		importFile(csv().item(1, "1.1พัน", "E001", "Serum"));
		assertThat(needs()).containsExactly("1:PRICE");
		deleteFile();
		loadFeed(line(1, "69"));

		checkAndWait();

		assertThat(price(1)).isEqualByComparingTo("69");
		assertThat(jdbc.sql("""
				SELECT price || ':' || active_flag || ':' || coalesce(deactivation_reason, '-')
				FROM marketplace_product ORDER BY product_id""").query(String.class).list())
				.containsExactly("79.00:N:PRICE_CHANGED", "69.00:Y:-");
		assertThat(needs()).isEmpty();
	}

	@Test
	void aPriceFromTheFeedDoesNotPassForAnImportOnTheDetailPage() throws Exception {
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));
		loadFeed(line(1, "79"));
		checkAndWait();
		importFile(csv().item(1, "1.1พัน", "E001", "Serum"));
		deleteFile();
		loadFeed(line(1, "69"));
		checkAndWait();
		String first = importedAt(1);
		String latest = importedAt(2);

		mvc.perform(get("/api/admin/products/{itemId}", 1).with(ADMIN)).andExpect(status().isOk())
				.andExpect(jsonPath("$.product.price").value(69.0))
				.andExpect(jsonPath("$.priceHistory[*].price", contains(79.0)))
				.andExpect(jsonPath("$.sales.fileImportedAt").value(first))
				.andExpect(jsonPath("$.imports.first.importedAt").value(first))
				.andExpect(jsonPath("$.imports.latest.importedAt").value(latest))
				.andExpect(jsonPath("$.feed.need").value(nullValue()))
				.andExpect(jsonPath("$.feed.missedInFileOf").value(nullValue()))
				.andExpect(jsonPath("$.feed.syncedAt").isNotEmpty());
	}

	@Test
	void theDetailPageSaysWhatAnItemWaitsForAndWhichFileDidNotHaveIt() throws Exception {
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));
		mvc.perform(get("/api/admin/products/{itemId}", 1).with(ADMIN))
				.andExpect(jsonPath("$.feed.need").value("PRICE"))
				.andExpect(jsonPath("$.feed.missedInFileOf").value(nullValue()))
				.andExpect(jsonPath("$.feed.syncedAt").value(nullValue()));
		loadFeed(line(2, "79"));
		checkAndWait();

		mvc.perform(get("/api/admin/products/{itemId}", 1).with(ADMIN))
				.andExpect(jsonPath("$.feed.need").value("PRICE"))
				.andExpect(jsonPath("$.feed.missedInFileOf").value(utc("SELECT finished_at FROM feed_file")));
	}

	@Test
	void anItemFoundWithoutASalePriceKeepsWaitingForOne() throws Exception {
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));
		loadFeed(line(1, ""));

		checkAndWait();

		assertThat(needs()).containsExactly("1:PRICE");
		assertThat(text("SELECT image_url FROM marketplace_product")).isEqualTo("https://cf/1");
		check().andExpect(status().isConflict());
	}

	@Test
	void aNumericPriceInALaterFileEndsTheWaitForTheFeedPrice() throws Exception {
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));
		loadFeed(line(1, "79"));
		checkAndWait();
		importFile(csv().item(1, "1.0พัน", "E001", "Serum"));

		importFile(csv().item(1, "79", "E001", "Serum"));

		assertThat(needs()).containsExactly("1:EXTRAS");
	}

	@Test
	void aPriceChangeAfterACheckCanUseTheSameFile() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum"));
		loadFeed(line(1, "90"));
		checkAndWait();

		importFile(csv().item(1, "95", "E001", "Serum"));

		check().andExpect(status().isAccepted());
		waitForJobs();
		assertThat(needs()).isEmpty();
	}

	@Test
	void aPriceChangeKeepsThePictureAndShopTypeUntilTheNextCheck() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum"));
		loadFeed(line(1, "90"));
		checkAndWait();

		importFile(csv().item(1, "95", "E001", "Serum"));

		assertThat(jdbc.sql("""
				SELECT price || ':' || shop_type || ':' || image_url || ':' || coalesce(list_price::text, '-') || ':'
				       || coalesce(stock::text, '-') || ':' || coalesce(item_rating::text, '-') || ':' || feed_need
				FROM marketplace_product WHERE active_flag = 'Y'""").query(String.class).single())
				.isEqualTo("95.00:MALL:https://cf/1:-:-:-:EXTRAS");
	}

	@Test
	void a429BlocksLoadingUntilTheGivenTime() throws Exception {
		when(client.download(any())).thenReturn(FeedDownload.rateLimited(Instant.now().plusSeconds(1800)));

		load().andExpect(status().isAccepted());
		waitForJobs();

		load().andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("429")));
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.retryAt").isString())
				.andExpect(jsonPath("$.lastLoad.outcome").value("RATE_LIMITED"));
		jdbc.sql("UPDATE feed_file SET retry_at = now() - interval '1 second'").update();
		feedHas(line(1, "1"));
		load().andExpect(status().isAccepted());
	}

	@Test
	void deletingTheFileDoesNotShortenTheWaitAfterA429() throws Exception {
		loadFeed(line(1, "1"));
		jdbc.sql("""
				INSERT INTO feed_file (started_at, finished_at, outcome, retry_at)
				VALUES (now(), now(), 'RATE_LIMITED', now() + interval '1 hour')""").update();

		deleteFile().andExpect(status().isNoContent());

		assertThat(files()).isEmpty();
		load().andExpect(status().isConflict()).andExpect(jsonPath("$.detail").value(containsString("429")));
	}

	@Test
	void aFailedLoadLeavesNoFileAndCanBeTriedAgain() throws Exception {
		when(client.download(any())).thenAnswer(call -> {
			Files.writeString(call.getArgument(0), "half");
			return FeedDownload.failed("หลุด");
		});

		load().andExpect(status().isAccepted());
		waitForJobs();

		assertThat(files()).isEmpty();
		load().andExpect(status().isAccepted());
	}

	@Test
	void anUnexpectedErrorEndsTheLoadInsteadOfBlockingTheButtons() throws Exception {
		when(client.download(any())).thenThrow(new IllegalStateException("boom"));

		load().andExpect(status().isAccepted());
		waitForJobs();

		mvc.perform(get("/api/admin/feed").with(ADMIN)).andExpect(jsonPath("$.lastLoad.outcome").value("FAILED"))
				.andExpect(jsonPath("$.loadRefusal").value(nullValue()));
	}

	@Test
	void twoPressesAtOnceStartOneLoadAndTheOthersWaitTheirTurn() throws Exception {
		release = new CountDownLatch(1);
		feedHas(line(1, "1"));
		Callable<Integer> press = () -> load().andReturn().getResponse().getStatus();
		try (var pool = Executors.newFixedThreadPool(2)) {
			List<Integer> answers = pool.invokeAll(List.of(press, press)).stream().map(f -> f.resultNow()).toList();
			assertThat(answers).containsExactlyInAnyOrder(202, 409);
		}

		mvc.perform(get("/api/admin/feed").with(ADMIN)).andExpect(jsonPath("$.running").value("LOAD"));
		check().andExpect(status().isConflict());
		deleteFile().andExpect(status().isConflict());
		housekeeping.cleanUp();
		release.countDown();
		waitForJobs();
		assertThat(files()).hasSize(1);
	}

	@Test
	void anExpiredFileIsNotUsedAndIsCleanedUp() throws Exception {
		importFile(csv().item(1, "100", "E001", "Serum"));
		loadFeed(line(1, "1"));
		housekeeping.cleanUp();
		assertThat(files()).hasSize(1);
		jdbc.sql("UPDATE feed_file SET finished_at = now() - interval '6 hours 1 second'").update();

		check().andExpect(status().isConflict());
		jdbc.sql("INSERT INTO feed_sync_run (started_at, requested_count, outcome) VALUES (now(), 1, 'RUNNING')").update();
		housekeeping.cleanUp();
		assertThat(files()).as("a file being read is left alone").hasSize(1);
		jdbc.sql("UPDATE feed_sync_run SET outcome = 'DONE'").update();
		housekeeping.cleanUp();

		assertThat(files()).isEmpty();
		load().andExpect(status().isAccepted());
	}

	@Test
	void aFileRemovedByHandCountsAsNoFile() throws Exception {
		loadFeed(line(1, "1"));
		Files.delete(dir.resolve("feed-1.csv"));

		mvc.perform(get("/api/admin/feed").with(ADMIN)).andExpect(jsonPath("$.file").value(nullValue()));
		load().andExpect(status().isAccepted());
	}

	@Test
	void afterARestartInterruptedJobsAreFailedAndHalfFilesRemoved() throws Exception {
		Files.writeString(dir.resolve("feed-1.csv.part"), "half");
		jdbc.sql("INSERT INTO feed_file (started_at, outcome) VALUES (now(), 'RUNNING')").update();
		jdbc.sql("INSERT INTO feed_sync_run (started_at, requested_count, outcome) VALUES (now(), 1, 'RUNNING')").update();

		housekeeping.afterStart();

		assertThat(files()).isEmpty();
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.running").value(nullValue()))
				.andExpect(jsonPath("$.lastLoad.outcome").value("FAILED"))
				.andExpect(jsonPath("$.checks[0].outcome").value("FAILED"));
	}

	@Test
	void theHistoryHasEveryCheckNewestFirstPageByPage() throws Exception {
		jdbc.sql("""
				INSERT INTO feed_sync_run (started_at, finished_at, requested_count, found_count, outcome, message)
				SELECT now(), now(), n, n - 1, 'DONE', 'รอบ ' || n FROM generate_series(1, 27) n""").update();

		mvc.perform(get("/api/admin/feed/checks").param("size", "25").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(27))
				.andExpect(jsonPath("$.items.length()").value(25))
				.andExpect(jsonPath("$.items[0].runId").value(27))
				.andExpect(jsonPath("$.items[0].requestedCount").value(27))
				.andExpect(jsonPath("$.items[0].foundCount").value(26))
				.andExpect(jsonPath("$.items[0].message").value("รอบ 27"));
		mvc.perform(get("/api/admin/feed/checks").param("size", "25").param("page", "1").with(ADMIN))
				.andExpect(jsonPath("$.items[*].runId", contains(2, 1)));
		mvc.perform(get("/api/admin/feed").with(ADMIN))
				.andExpect(jsonPath("$.checks[*].runId", contains(27, 26, 25, 24, 23)));
	}

	@Test
	void theHistoryHasEveryLoadWithItsSizeAndWhyItFailed() throws Exception {
		jdbc.sql("""
				INSERT INTO feed_file (started_at, finished_at, outcome, size_bytes, message) VALUES
				(now(), now(), 'DONE', 4000000000, NULL), (now(), now(), 'FAILED', NULL, 'หลุด')""").update();

		mvc.perform(get("/api/admin/feed/loads").with(ADMIN))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.total").value(2))
				.andExpect(jsonPath("$.items[*].fileId", contains(2, 1)))
				.andExpect(jsonPath("$.items[0].message").value("หลุด"))
				.andExpect(jsonPath("$.items[0].sizeBytes").value(nullValue()))
				.andExpect(jsonPath("$.items[1].outcome").value("DONE"))
				.andExpect(jsonPath("$.items[1].sizeBytes").value(4000000000L));
		mvc.perform(get("/api/admin/feed/loads").param("size", "1").param("page", "1").with(ADMIN))
				.andExpect(jsonPath("$.items[*].fileId", contains(1)));
	}

	@Test
	void refusesAHistoryPageThatCannotBe() throws Exception {
		for (String list : List.of("checks", "loads")) {
			mvc.perform(get("/api/admin/feed/" + list).param("size", "201").with(ADMIN)).andExpect(status().isBadRequest());
			mvc.perform(get("/api/admin/feed/" + list).param("size", "0").with(ADMIN)).andExpect(status().isBadRequest());
			mvc.perform(get("/api/admin/feed/" + list).param("page", "-1").with(ADMIN)).andExpect(status().isBadRequest());
		}
	}

	@Test
	void needsAdminLogin() throws Exception {
		mvc.perform(get("/api/admin/feed/checks")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/feed/loads")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/feed")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/feed/file")).andExpect(status().isUnauthorized());
		mvc.perform(delete("/api/admin/feed/file")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/admin/feed/checks")).andExpect(status().isUnauthorized());
	}

	private void feedHas(String lines) {
		doAnswer(call -> {
			release.await(10, TimeUnit.SECONDS);
			Path part = call.getArgument(0);
			Files.writeString(part, HEADER + lines);
			return FeedDownload.done(Files.size(part));
		}).when(client).download(any());
	}

	private static String line(long itemId, String salePrice) {
		return "t," + itemId + ",77,150," + salePrice + ",9,4.5,4.8,Official shop,Non-Preferred shop,https://cf/" + itemId
				+ "\n";
	}

	private void loadFeed(String lines) throws Exception {
		feedHas(lines);
		load().andExpect(status().isAccepted());
		waitForJobs();
	}

	private void checkAndWait() throws Exception {
		check().andExpect(status().isAccepted());
		waitForJobs();
	}

	private ResultActions load() throws Exception {
		return send(post("/api/admin/feed/file"));
	}

	private ResultActions check() throws Exception {
		return send(post("/api/admin/feed/checks"));
	}

	private ResultActions deleteFile() throws Exception {
		return send(delete("/api/admin/feed/file"));
	}

	private ResultActions send(MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.with(ADMIN));
	}

	private void importFile(TestCsv csv) throws Exception {
		mvc.perform(multipart("/api/admin/imports?category=DRPONG").file(csv.file()).with(ADMIN)).andExpect(status().isOk());
	}

	private void waitForJobs() throws InterruptedException {
		Instant deadline = Instant.now().plusSeconds(10);
		while (jdbc.sql("""
				SELECT (SELECT count(*) FROM feed_file WHERE outcome = 'RUNNING')
				     + (SELECT count(*) FROM feed_sync_run WHERE outcome = 'RUNNING')""").query(Long.class).single() > 0) {
			assertThat(Instant.now()).as("a feed job must end").isBefore(deadline);
			Thread.sleep(20);
		}
	}

	private Duration keptFor() throws Exception {
		String json = mvc.perform(get("/api/admin/feed").with(ADMIN)).andReturn().getResponse().getContentAsString();
		return Duration.between(Instant.parse(com.jayway.jsonpath.JsonPath.read(json, "$.file.loadedAt")),
				Instant.parse(com.jayway.jsonpath.JsonPath.read(json, "$.file.expiresAt")));
	}

	private List<Path> files() throws IOException {
		try (Stream<Path> files = Files.list(dir)) {
			return files.toList();
		}
	}

	private String importedAt(long batchId) {
		return utc("SELECT imported_at FROM import_batch WHERE batch_id = " + batchId);
	}

	/** One time as the API writes it. */
	private String utc(String sql) {
		return jdbc.sql(sql).query((rs, n) -> rs.getTimestamp(1).toInstant()).single().toString();
	}

	private List<String> needs() {
		return jdbc.sql("""
				SELECT item_id || ':' || feed_need FROM marketplace_product
				WHERE active_flag = 'Y' AND feed_need IS NOT NULL ORDER BY item_id""").query(String.class).list();
	}

	private BigDecimal price(long itemId) {
		return jdbc.sql("SELECT price FROM marketplace_product WHERE item_id = " + itemId + " AND active_flag = 'Y'")
				.query(BigDecimal.class).single();
	}

	private String text(String sql) {
		return jdbc.sql(sql).query(String.class).single();
	}

}
