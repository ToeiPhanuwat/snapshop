package com.snapshop.dto.response;

import java.time.Instant;

/**
 * One look-up in the feed. {@code outcome} is RUNNING, DONE, INCOMPLETE or FAILED; look-ups from before the feed was
 * kept as a file may also be RATE_LIMITED, and carry the import that started them.
 */
public record FeedSyncRunResponse(
		long runId,
		Long importBatchId,
		Instant startedAt,
		Instant finishedAt,
		int requestedCount,
		int foundCount,
		String outcome,
		String message) {
}
