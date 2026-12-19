package com.snapshop.service.feed;

import java.time.Instant;

/**
 * How one attempt to load the feed file ended.
 *
 * @param sizeBytes size of the saved file; null unless DONE
 * @param message   what an admin should know
 * @param retryAt   when Shopee may be asked again; null unless RATE_LIMITED
 */
public record FeedDownload(Outcome outcome, Long sizeBytes, String message, Instant retryAt) {

	/** Same names as the {@code outcome} column of feed_file (RUNNING is only ever stored). */
	public enum Outcome {
		DONE,
		/** Shopee answered 429 Too Many Requests. */
		RATE_LIMITED,
		FAILED
	}

	public static FeedDownload done(long sizeBytes) {
		return new FeedDownload(Outcome.DONE, sizeBytes, "โหลดครบ", null);
	}

	public static FeedDownload rateLimited(Instant retryAt) {
		return new FeedDownload(Outcome.RATE_LIMITED, null, "Shopee ตอบ 429 ให้รอก่อนโหลดใหม่", retryAt);
	}

	public static FeedDownload failed(String message) {
		return new FeedDownload(Outcome.FAILED, null, message, null);
	}

}
