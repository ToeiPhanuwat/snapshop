package com.snapshop.repository;

import com.snapshop.dto.response.FeedLoadResponse;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

/** Log of feed loads (table feed_file): one row for every time Shopee was asked for the file. */
@Repository
public class FeedFileRepository {

	private final JdbcClient jdbc;

	public FeedFileRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** A load that ended well and whose file no admin deleted. */
	public record Loaded(long fileId, Instant loadedAt, long sizeBytes) {
	}

	public long start(Instant now) {
		GeneratedKeyHolder keys = new GeneratedKeyHolder();
		jdbc.sql("INSERT INTO feed_file (started_at, outcome) VALUES (:now, 'RUNNING')")
				.param("now", Timestamp.from(now)).update(keys, "file_id");
		return keys.getKey().longValue();
	}

	public void finish(long fileId, String outcome, Long sizeBytes, String message, Instant retryAt, Instant now) {
		jdbc.sql("""
				UPDATE feed_file SET finished_at = :now, outcome = :outcome, size_bytes = :size, message = :message,
				       retry_at = :retryAt
				WHERE file_id = :id""")
				.param("now", Timestamp.from(now)).param("outcome", outcome).param("size", sizeBytes)
				.param("message", message).param("retryAt", retryAt == null ? null : Timestamp.from(retryAt))
				.param("id", fileId).update();
	}

	public void markDeleted(long fileId, Instant now) {
		jdbc.sql("UPDATE feed_file SET deleted_at = :now WHERE file_id = :id")
				.param("now", Timestamp.from(now)).param("id", fileId).update();
	}

	public Optional<Loaded> newestSince(Instant oldest) {
		return jdbc.sql("""
				SELECT file_id, finished_at, size_bytes FROM feed_file
				WHERE outcome = 'DONE' AND deleted_at IS NULL AND finished_at > :oldest
				ORDER BY file_id DESC LIMIT 1""")
				.param("oldest", Timestamp.from(oldest))
				.query((rs, n) -> new Loaded(rs.getLong("file_id"), rs.getTimestamp("finished_at").toInstant(),
						rs.getLong("size_bytes"))).optional();
	}

	/** The latest time Shopee told us to wait until, also when it has passed. */
	public Optional<Instant> retryAt() {
		return jdbc.sql("SELECT retry_at FROM feed_file WHERE retry_at IS NOT NULL ORDER BY retry_at DESC LIMIT 1")
				.query((rs, n) -> rs.getTimestamp("retry_at").toInstant()).optional();
	}

	public boolean hasRunning() {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM feed_file WHERE outcome = 'RUNNING')")
				.query(Boolean.class).single();
	}

	/** After a restart nothing can still be running, so a RUNNING row means the app stopped halfway. */
	public void failInterrupted(Instant now) {
		jdbc.sql("""
				UPDATE feed_file SET finished_at = :now, outcome = 'FAILED', message = 'แอปหยุดกลางทาง'
				WHERE outcome = 'RUNNING'""").param("now", Timestamp.from(now)).update();
	}

	public Optional<FeedLoadResponse> last() {
		return jdbc.sql("""
				SELECT started_at, finished_at, outcome, message FROM feed_file ORDER BY file_id DESC LIMIT 1""")
				.query((rs, n) -> {
					Timestamp finished = rs.getTimestamp("finished_at");
					return new FeedLoadResponse(rs.getTimestamp("started_at").toInstant(),
							finished == null ? null : finished.toInstant(), rs.getString("outcome"),
							rs.getString("message"));
				}).optional();
	}

}
