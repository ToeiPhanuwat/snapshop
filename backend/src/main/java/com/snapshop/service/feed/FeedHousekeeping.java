package com.snapshop.service.feed;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Deletes expired feed files on its own, and tidies up after a restart that cut a job short. */
@Component
public class FeedHousekeeping {

	private static final Logger LOG = LoggerFactory.getLogger(FeedHousekeeping.class);

	private final FeedJobs jobs;

	FeedHousekeeping(FeedJobs jobs) {
		this.jobs = jobs;
	}

	/** An exception from here would stop the whole application, so a folder that cannot be read is only logged. */
	@EventListener(ApplicationReadyEvent.class)
	public void afterStart() {
		jobs.failInterrupted();
		try {
			jobs.cleanUp();
		} catch (RuntimeException e) {
			LOG.error("The feed folder could not be cleaned up; check that it exists and the backend may read it", e);
		}
	}

	@Scheduled(initialDelayString = "PT5M", fixedDelayString = "PT5M")
	public void cleanUp() {
		jobs.cleanUp();
	}

}
