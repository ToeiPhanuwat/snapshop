package com.snapshop.config;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Where to load the Shopee product feed from and where to keep it. The link is a secret: it comes from the
 * {@code FEED_URL} environment variable and is never stored in the repository. Empty means it cannot be loaded.
 *
 * @param dir            folder for the loaded file (several gigabytes); the default is relative to backend/, where
 *                       mvnw runs, so it matches the folder Docker mounts
 * @param keepFor        how long a loaded file may be used before it is deleted
 * @param connectTimeout time to open the connection
 * @param readTimeout    longest silence on an open connection
 */
@ConfigurationProperties("snapshop.feed")
public record FeedProperties(String url, String dir, Duration keepFor, Duration connectTimeout, Duration readTimeout) {

	public FeedProperties {
		url = url == null ? "" : url.strip();
		dir = dir == null ? "../feed-cache" : dir;
		keepFor = keepFor == null ? Duration.ofHours(6) : keepFor;
		connectTimeout = connectTimeout == null ? Duration.ofSeconds(15) : connectTimeout;
		readTimeout = readTimeout == null ? Duration.ofMinutes(5) : readTimeout;
	}

	public boolean enabled() {
		return !url.isBlank();
	}

	/** The folder as an absolute path; bound as text for the reason given in {@link ProductImageProperties#path()}. */
	public Path path() {
		return Path.of(dir).toAbsolutePath().normalize();
	}

}
