package com.snapshop.service.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.snapshop.config.FeedProperties;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FeedFolderTest {

	@TempDir
	Path dir;

	@Test
	void aFileCountsOnlyOnceItIsPublished() throws IOException {
		FeedFolder folder = folder(dir.resolve("new"));
		Files.writeString(folder.part(7), "x");

		assertThat(folder.exists(7)).isFalse();
		folder.publish(7);

		assertThat(folder.exists(7)).isTrue();
		assertThat(folder.part(7)).doesNotExist();
		assertThat(folder.file(7)).hasContent("x");
	}

	@Test
	void cleanUpKeepsTheCurrentFileAndEverythingItDidNotMake() throws IOException {
		FeedFolder folder = folder(dir);
		for (String name : new String[] {"feed-1.csv", "feed-2.csv", "feed-2.csv.part", "feed-3.csv.part",
				"feed-x.csv", "my-feed-1.csv", "feed-1.csv.bak", "notes.txt"}) {
			Files.writeString(dir.resolve(name), "x");
		}

		folder.deleteAllExcept(2L);
		assertThat(names()).containsExactlyInAnyOrder("feed-2.csv", "feed-x.csv", "my-feed-1.csv", "feed-1.csv.bak",
				"notes.txt");

		folder.deleteAllExcept(null);
		assertThat(names()).doesNotContain("feed-2.csv").contains("notes.txt");
	}

	@Test
	void cleanUpOfAMissingFolderDoesNothing() throws IOException {
		folder(dir.resolve("missing")).deleteAllExcept(null);

		assertThat(dir.resolve("missing")).doesNotExist();
	}

	private static FeedFolder folder(Path dir) {
		return new FeedFolder(new FeedProperties("", dir.toString(), null, null, null));
	}

	private java.util.List<String> names() throws IOException {
		try (Stream<Path> files = Files.list(dir)) {
			return files.map(p -> p.getFileName().toString()).toList();
		}
	}

}
