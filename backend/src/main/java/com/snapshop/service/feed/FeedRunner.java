package com.snapshop.service.feed;

import com.snapshop.repository.FeedFileRepository;
import com.snapshop.repository.FeedSyncRunRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * Does the jobs {@link FeedJobs} allowed, on the single feed thread; the caller does not wait. Whatever happens, the
 * job ends with a stored outcome, because a job left RUNNING would block every feed button.
 */
@Service
public class FeedRunner {

	private static final Logger LOG = LoggerFactory.getLogger(FeedRunner.class);

	private final FeedClient client;
	private final FeedFolder folder;
	private final FeedApplier applier;
	private final FeedFileRepository files;
	private final FeedSyncRunRepository checks;

	FeedRunner(FeedClient client, FeedFolder folder, FeedApplier applier, FeedFileRepository files,
			FeedSyncRunRepository checks) {
		this.client = client;
		this.folder = folder;
		this.applier = applier;
		this.files = files;
		this.checks = checks;
	}

	@Async("feedSyncExecutor")
	public void load(long fileId) {
		FeedDownload result;
		try {
			result = download(fileId);
		} catch (IOException | RuntimeException e) {
			LOG.error("Feed load {} failed", fileId, e);
			result = FeedDownload.failed(e.getClass().getSimpleName());
		}
		files.finish(fileId, result.outcome().name(), result.sizeBytes(), result.message(), result.retryAt(),
				Instant.now());
	}

	private FeedDownload download(long fileId) throws IOException {
		Path part = folder.part(fileId);
		try {
			FeedDownload result = client.download(part);
			if (result.outcome() == FeedDownload.Outcome.DONE) {
				folder.publish(fileId);
			}
			return result;
		} finally {
			Files.deleteIfExists(part);
		}
	}

	@Async("feedSyncExecutor")
	public void check(FeedJobs.Check check) {
		try (InputStream file = Files.newInputStream(folder.file(check.fileId()))) {
			FeedReader.Result read = FeedReader.read(file, check.itemIds());
			applier.apply(check, read);
			String found = "เจอ " + read.found().size() + "/" + check.itemIds().size() + " รายการ";
			checks.finish(check.runId(), read.found().size(), read.finished() ? "DONE" : "INCOMPLETE",
					read.finished() ? found : "อ่านไฟล์ไม่จบ " + found, Instant.now());
		} catch (IOException | RuntimeException e) {
			LOG.error("Feed look-up {} failed", check.runId(), e);
			checks.finish(check.runId(), 0, "FAILED", e.getClass().getSimpleName(), Instant.now());
		}
	}

}
