package com.snapshop.controller;

import com.snapshop.dto.request.HistoryPageRequest;
import com.snapshop.dto.response.FeedLoadResponse;
import com.snapshop.dto.response.FeedStateResponse;
import com.snapshop.dto.response.FeedSyncRunResponse;
import com.snapshop.dto.response.PageResponse;
import com.snapshop.service.feed.FeedJobs;
import com.snapshop.service.feed.FeedRunner;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Loading and checking go on after the answer (202); their progress and result are in {@link #state()}. */
@RestController
@RequestMapping("/api/admin/feed")
public class AdminFeedController {

	private final FeedJobs jobs;
	private final FeedRunner runner;

	public AdminFeedController(FeedJobs jobs, FeedRunner runner) {
		this.jobs = jobs;
		this.runner = runner;
	}

	@GetMapping
	public FeedStateResponse state() {
		return jobs.state();
	}

	@GetMapping("/checks")
	public PageResponse<FeedSyncRunResponse> checkHistory(@Valid @ModelAttribute HistoryPageRequest request) {
		return jobs.checkHistory(request);
	}

	@GetMapping("/loads")
	public PageResponse<FeedLoadResponse> loadHistory(@Valid @ModelAttribute HistoryPageRequest request) {
		return jobs.loadHistory(request);
	}

	/** Asks Shopee for the feed file and keeps it; no product changes. */
	@PostMapping("/file")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public void load() {
		runner.load(jobs.startLoad());
	}

	@DeleteMapping("/file")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteFile() {
		jobs.deleteFile();
	}

	/** Looks the waiting items up in the stored file; Shopee is not asked. */
	@PostMapping("/checks")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public void check() {
		runner.check(jobs.startCheck());
	}

}
