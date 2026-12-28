package com.snapshop.dto.response;

import com.snapshop.service.feed.CurrentFeedFile;
import com.snapshop.service.feed.FeedState;
import java.time.Instant;
import java.util.List;

/**
 * Everything the admin's feed panel shows. A {@code ...Refusal} says in Thai why that button cannot be pressed now;
 * null means it can.
 *
 * @param file           the stored feed file, null when there is none to use
 * @param retryAt        Shopee asked us not to load again before this time; null when there is nothing to wait for
 * @param waitingCount   items that still need something from the feed
 * @param checkableCount those not yet looked up in the stored file
 * @param checks        the last few look-ups, newest first
 */
public record FeedStateResponse(
		File file,
		Instant retryAt,
		FeedState.Job running,
		long waitingCount,
		long checkableCount,
		String loadRefusal,
		String checkRefusal,
		String deleteRefusal,
		FeedLoadResponse lastLoad,
		List<FeedSyncRunResponse> checks) {

	public record File(Instant loadedAt, Instant expiresAt, long sizeBytes) {

		static File of(CurrentFeedFile f) {
			return f == null ? null : new File(f.loadedAt(), f.expiresAt(), f.sizeBytes());
		}
	}

	public static FeedStateResponse of(FeedState s, FeedLoadResponse lastLoad, List<FeedSyncRunResponse> checks) {
		return new FeedStateResponse(File.of(s.file()), s.rateLimited() ? s.retryAt() : null, s.running(), s.waiting(),
				s.checkable(), s.loadRefusal(), s.checkRefusal(), s.deleteRefusal(), lastLoad, checks);
	}

}
