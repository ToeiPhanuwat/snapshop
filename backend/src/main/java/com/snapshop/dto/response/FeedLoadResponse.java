package com.snapshop.dto.response;

import java.time.Instant;

/**
 * One request to Shopee for the feed file. {@code outcome} is RUNNING, DONE, RATE_LIMITED or FAILED.
 *
 * @param sizeBytes null when no whole file came
 */
public record FeedLoadResponse(long fileId, Instant startedAt, Instant finishedAt, String outcome, Long sizeBytes,
		String message) {
}
