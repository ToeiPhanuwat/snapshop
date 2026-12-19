package com.snapshop.repository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Held for the moment it takes to decide whether a feed job may start and to store that it did, so two admins who
 * press at once start one job. Released when the transaction ends; the job itself runs without it.
 */
@Repository
public class FeedLockRepository {

	private static final long FEED_LOCK_KEY = 7_400_002L;

	private final JdbcClient jdbc;

	public FeedLockRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public void lockForThisTransaction() {
		jdbc.sql("SELECT pg_advisory_xact_lock(?)").param(FEED_LOCK_KEY).query().singleRow();
	}

}
