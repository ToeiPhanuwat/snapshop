package com.snapshop.service.feed;

import com.snapshop.config.FeedProperties;
import com.snapshop.dto.request.HistoryPageRequest;
import com.snapshop.dto.response.FeedLoadResponse;
import com.snapshop.dto.response.FeedStateResponse;
import com.snapshop.dto.response.FeedSyncRunResponse;
import com.snapshop.dto.response.PageResponse;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.repository.FeedFileRepository;
import com.snapshop.repository.FeedLockRepository;
import com.snapshop.repository.FeedSyncRunRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.service.feed.FeedState.Job;
import java.time.Instant;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Decides which feed job may start and stores that it runs. One job at a time: every decision is made and stored
 * under one lock, and committed before the job begins, so a page that reloads right away already sees it.
 */
@Service
@Transactional
public class FeedJobs {

	private final FeedProperties properties;
	private final FeedFolder folder;
	private final FeedLockRepository lock;
	private final FeedFileRepository files;
	private final FeedSyncRunRepository checks;
	private final MarketplaceProductRepository products;

	FeedJobs(FeedProperties properties, FeedFolder folder, FeedLockRepository lock, FeedFileRepository files,
			FeedSyncRunRepository checks, MarketplaceProductRepository products) {
		this.properties = properties;
		this.folder = folder;
		this.lock = lock;
		this.files = files;
		this.checks = checks;
		this.products = products;
	}

	/** A look-up that was allowed to start: these items, in this file. */
	public record Check(long runId, long fileId, Set<Long> itemIds) {
	}

	@Transactional(readOnly = true)
	public FeedStateResponse state() {
		return FeedStateResponse.of(current(), files.last().orElse(null), checks.recent());
	}

	@Transactional(readOnly = true)
	public PageResponse<FeedSyncRunResponse> checkHistory(HistoryPageRequest request) {
		return checks.page(request.page(), request.size());
	}

	@Transactional(readOnly = true)
	public PageResponse<FeedLoadResponse> loadHistory(HistoryPageRequest request) {
		return files.page(request.page(), request.size());
	}

	/** Makes room first: an expired file may still be there, and two would need twice the disk. */
	public long startLoad() {
		lock.lockForThisTransaction();
		refuseIf(current().loadRefusal());
		folder.deleteAllExcept(null);
		return files.start(Instant.now());
	}

	public Check startCheck() {
		lock.lockForThisTransaction();
		FeedState state = current();
		refuseIf(state.checkRefusal());
		long fileId = state.file().fileId();
		Set<Long> itemIds = Set.copyOf(products.findItemIdsToCheck(ActiveFlag.Y, fileId));
		return new Check(checks.start(itemIds.size(), Instant.now()), fileId, itemIds);
	}

	public void deleteFile() {
		lock.lockForThisTransaction();
		FeedState state = current();
		refuseIf(state.deleteRefusal());
		files.markDeleted(state.file().fileId(), Instant.now());
		folder.deleteAllExcept(null);
	}

	/** Removes expired and abandoned files, unless a job is using the folder. */
	public void cleanUp() {
		lock.lockForThisTransaction();
		FeedState state = current();
		if (state.running() == null) {
			folder.deleteAllExcept(state.file() == null ? null : state.file().fileId());
		}
	}

	public void failInterrupted() {
		Instant now = Instant.now();
		files.failInterrupted(now);
		checks.failInterrupted(now);
	}

	private FeedState current() {
		Instant now = Instant.now();
		CurrentFeedFile file = files.newestSince(now.minus(properties.keepFor()))
				.filter(f -> folder.exists(f.fileId()))
				.map(f -> new CurrentFeedFile(f.fileId(), f.loadedAt(), f.loadedAt().plus(properties.keepFor()),
						f.sizeBytes()))
				.orElse(null);
		long waiting = products.countWaitingForFeed(ActiveFlag.Y);
		long checkable = file == null ? waiting : products.findItemIdsToCheck(ActiveFlag.Y, file.fileId()).size();
		return new FeedState(properties.enabled(), now, file, files.retryAt().orElse(null), running(), waiting,
				checkable);
	}

	private Job running() {
		if (files.hasRunning()) {
			return Job.LOAD;
		}
		return checks.hasRunning() ? Job.CHECK : null;
	}

	private static void refuseIf(String refusal) {
		if (refusal != null) {
			throw new BusinessRuleException(refusal);
		}
	}

}
