package com.snapshop.service.feed;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Deletes expired feed files on its own, and tidies up after a restart that cut a job short. */
@Component
public class FeedHousekeeping {

	private final FeedJobs jobs;

	FeedHousekeeping(FeedJobs jobs) {
		this.jobs = jobs;
	}

	@EventListener(ApplicationReadyEvent.class)
	public void afterStart() {
		jobs.failInterrupted();
		jobs.cleanUp();
	}

	@Scheduled(initialDelayString = "PT5M", fixedDelayString = "PT5M")
	public void cleanUp() {
		jobs.cleanUp();
	}

}
