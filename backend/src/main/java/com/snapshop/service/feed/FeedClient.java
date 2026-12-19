package com.snapshop.service.feed;

import com.snapshop.config.FeedProperties;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * Saves the feed behind the configured link to a file. It asks once: a 429 answer is reported with the time Shopee
 * wants us to wait, never retried here.
 */
@Component
public class FeedClient {

	private static final int TOO_MANY_REQUESTS = 429;

	private final FeedProperties properties;

	public FeedClient(FeedProperties properties) {
		this.properties = properties;
	}

	/** {@code target} holds the whole feed only when the outcome is DONE; otherwise it may hold a part of it. */
	public FeedDownload download(Path target) {
		HttpURLConnection connection = null;
		try {
			connection = open();
			return switch (connection.getResponseCode()) {
				case HttpURLConnection.HTTP_OK -> save(connection, target);
				case TOO_MANY_REQUESTS -> FeedDownload
						.rateLimited(RetryAfter.from(connection.getHeaderField("Retry-After"), Instant.now()));
				default -> FeedDownload.failed("feed ตอบ HTTP " + connection.getResponseCode());
			};
		} catch (IOException e) {
			return FeedDownload.failed("โหลด feed ไม่ได้: " + e.getClass().getSimpleName());
		} finally {
			if (connection != null) {
				connection.disconnect();
			}
		}
	}

	/**
	 * HttpURLConnection because its read timeout also covers silence in the middle of the file, which HttpClient's
	 * does not. The link answers 302 to where the file really is; redirects are followed, but never from https to http.
	 */
	private HttpURLConnection open() throws IOException {
		HttpURLConnection connection = (HttpURLConnection) URI.create(properties.url()).toURL().openConnection();
		connection.setConnectTimeout((int) properties.connectTimeout().toMillis());
		connection.setReadTimeout((int) properties.readTimeout().toMillis());
		return connection;
	}

	/** A connection that breaks or goes silent before the promised length throws, so a short file is never DONE. */
	private static FeedDownload save(HttpURLConnection connection, Path target) throws IOException {
		long saved;
		try (InputStream body = connection.getInputStream()) {
			saved = Files.copy(body, target, StandardCopyOption.REPLACE_EXISTING);
		}
		try (InputStream file = Files.newInputStream(target)) {
			return FeedReader.isFeed(file) ? FeedDownload.done(saved)
					: FeedDownload.failed("ไฟล์ที่ได้ไม่ใช่ feed (ไม่มีคอลัมน์ itemid, shopid)");
		}
	}

}
