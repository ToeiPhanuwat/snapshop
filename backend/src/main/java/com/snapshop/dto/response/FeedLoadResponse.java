package com.snapshop.dto.response;

import java.time.Instant;

/** One request to Shopee for the feed file. {@code outcome} is RUNNING, DONE, RATE_LIMITED or FAILED. */
public record FeedLoadResponse(Instant startedAt, Instant finishedAt, String outcome, String message) {
}
