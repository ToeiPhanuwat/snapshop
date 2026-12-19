package com.snapshop.service.feed;

import java.time.Instant;

/** The stored feed file that look-ups may use: loaded completely, not expired, not deleted. */
public record CurrentFeedFile(long fileId, Instant loadedAt, Instant expiresAt, long sizeBytes) {
}
