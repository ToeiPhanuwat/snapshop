package com.snapshop.service.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.snapshop.config.FeedProperties;
import com.snapshop.service.feed.FeedDownload.Outcome;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Never talks to the real feed: every answer comes from a server inside the test. */
class FeedClientTest {

	static final String FEED = FeedReaderTest.HEADER + "t,11,7,129,79,5,4.5,4.8,Official shop,Non-Preferred shop,x\n";

	@TempDir
	Path dir;

	HttpServer server;
	final AtomicInteger requests = new AtomicInteger();

	@AfterEach
	void stop() {
		if (server != null) {
			server.stop(0);
		}
	}

	@Test
	void savesTheWholeFeed() throws IOException {
		serve(200, null, FEED);

		FeedDownload download = download("/feed");

		assertThat(download.outcome()).isEqualTo(Outcome.DONE);
		assertThat(download.sizeBytes()).isEqualTo(FEED.getBytes(StandardCharsets.UTF_8).length);
		assertThat(download.retryAt()).isNull();
		assertThat(target()).hasContent(FEED);
	}

	@Test
	void followsTheRedirectToWhereTheFeedFileReallyIs() throws IOException {
		serve(200, null, FEED);
		server.createContext("/link", exchange -> {
			exchange.getResponseHeaders().add("Location", "/feed?signature=abc");
			exchange.sendResponseHeaders(302, -1);
			exchange.close();
		});

		assertThat(download("/link").outcome()).isEqualTo(Outcome.DONE);
		assertThat(target()).hasContent(FEED);
	}

	@Test
	void a429IsReportedWithTheTimeToWaitAndNeverRetried() throws IOException {
		serve(429, "1800", "");
		Instant before = Instant.now();

		FeedDownload download = download("/feed");

		assertThat(download.outcome()).isEqualTo(Outcome.RATE_LIMITED);
		assertThat(download.message()).contains("429");
		assertThat(download.retryAt()).isBetween(before.plusSeconds(1800), Instant.now().plusSeconds(1800));
		assertThat(requests).hasValue(1);
	}

	@Test
	void anotherStatusIsAFailure() throws IOException {
		serve(500, null, "");

		FeedDownload download = download("/feed");

		assertThat(download.outcome()).isEqualTo(Outcome.FAILED);
		assertThat(download.message()).contains("500");
	}

	@ParameterizedTest
	@ValueSource(strings = {"<html><body>Please log in</body></html>\n", "<p>a,,b,,c</p>\n", "itemid,title\n1,x\n"})
	void aPageThatIsNotTheFeedIsAFailure(String page) throws IOException {
		serve(200, null, page);

		FeedDownload download = download("/feed");

		assertThat(download.outcome()).isEqualTo(Outcome.FAILED);
		assertThat(download.message()).contains("ไม่ใช่ feed");
	}

	@Test
	void aConnectionThatBreaksHalfwayIsAFailure() throws Exception {
		FeedDownload download = rawAnswer(0);

		assertThat(download.outcome()).isEqualTo(Outcome.FAILED);
		assertThat(download.message()).contains("โหลด feed ไม่ได้");
	}

	@Test
	void aConnectionThatGoesSilentIsGivenUp() throws Exception {
		Instant before = Instant.now();

		FeedDownload download = rawAnswer(8000);

		assertThat(download.outcome()).isEqualTo(Outcome.FAILED);
		assertThat(Duration.between(before, Instant.now())).isLessThan(Duration.ofSeconds(6));
	}

	@Test
	void anUnreachableFeedIsAFailure() throws IOException {
		serve(200, null, FEED);
		int port = server.getAddress().getPort();
		server.stop(0);

		FeedDownload download = client("http://localhost:" + port + "/feed").download(target());

		assertThat(download.outcome()).isEqualTo(Outcome.FAILED);
		assertThat(download.message()).contains("โหลด feed ไม่ได้");
	}

	/** Promises 1000 bytes, sends the start of a feed, stays silent for {@code silentMs} and hangs up. */
	private FeedDownload rawAnswer(long silentMs) throws Exception {
		try (ServerSocket socket = new ServerSocket(0)) {
			Thread answering = Thread.ofVirtual().start(() -> {
				try (Socket s = socket.accept()) {
					s.getInputStream().read(new byte[4096]);
					s.getOutputStream().write(("HTTP/1.1 200 OK\r\nContent-Length: 1000\r\n\r\n" + FEED)
							.getBytes(StandardCharsets.UTF_8));
					s.getOutputStream().flush();
					Thread.sleep(silentMs);
				} catch (IOException | InterruptedException e) {
					// the client hung up first, or the test is over
				}
			});
			try {
				return client("http://localhost:" + socket.getLocalPort() + "/feed").download(target());
			} finally {
				answering.interrupt();
			}
		}
	}

	private Path target() {
		return dir.resolve("feed-1.csv.part");
	}

	private FeedDownload download(String path) {
		return client("http://localhost:" + server.getAddress().getPort() + path).download(target());
	}

	private static FeedClient client(String url) {
		return new FeedClient(new FeedProperties(url, null, null, Duration.ofSeconds(2), Duration.ofSeconds(1)));
	}

	private void serve(int status, String retryAfter, String body) throws IOException {
		server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
		server.createContext("/feed", exchange -> answer(exchange, status, retryAfter, body));
		server.start();
	}

	private void answer(HttpExchange exchange, int status, String retryAfter, String body) throws IOException {
		requests.incrementAndGet();
		byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
		if (retryAfter != null) {
			exchange.getResponseHeaders().add("Retry-After", retryAfter);
		}
		exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
		if (bytes.length > 0) {
			exchange.getResponseBody().write(bytes);
		}
		exchange.close();
	}

}
