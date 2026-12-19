package com.snapshop.service.feed;

import com.snapshop.config.FeedProperties;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The folder of loaded feed files. A file is written as {@code feed-7.csv.part} and gets its real name once it is
 * complete, so a half-loaded file is never read.
 */
@Component
class FeedFolder {

	private static final Logger LOG = LoggerFactory.getLogger(FeedFolder.class);
	private static final Pattern OURS = Pattern.compile("feed-\\d+\\.csv(\\.part)?");

	private final Path dir;

	FeedFolder(FeedProperties properties) {
		this.dir = properties.path();
	}

	Path file(long fileId) {
		return dir.resolve("feed-" + fileId + ".csv");
	}

	/** Where to write file {@code fileId} while it is loading; creates the folder. */
	Path part(long fileId) {
		try {
			Files.createDirectories(dir);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		return dir.resolve("feed-" + fileId + ".csv.part");
	}

	void publish(long fileId) {
		try {
			Files.move(part(fileId), file(fileId), StandardCopyOption.ATOMIC_MOVE);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	boolean exists(long fileId) {
		return Files.isRegularFile(file(fileId));
	}

	/** Deletes every feed file but the one to keep (null: all). Files with other names are not ours and stay. */
	void deleteAllExcept(Long keepFileId) {
		if (!Files.isDirectory(dir)) {
			return;
		}
		Path keep = keepFileId == null ? null : file(keepFileId);
		ours().stream().filter(p -> !p.equals(keep)).forEach(FeedFolder::delete);
	}

	private List<Path> ours() {
		try (Stream<Path> files = Files.list(dir)) {
			return files.filter(p -> OURS.matcher(p.getFileName().toString()).matches()).toList();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** A file another program holds open cannot be deleted on Windows; the next clean-up tries again. */
	private static void delete(Path file) {
		try {
			Files.deleteIfExists(file);
		} catch (IOException e) {
			LOG.warn("Feed file {} could not be deleted yet", file, e);
		}
	}

}
