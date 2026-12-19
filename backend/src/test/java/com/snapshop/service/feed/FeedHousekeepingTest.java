package com.snapshop.service.feed;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;

import java.io.IOException;
import java.io.UncheckedIOException;
import org.junit.jupiter.api.Test;

class FeedHousekeepingTest {

	final FeedJobs jobs = mock(FeedJobs.class);

	/** An exception here would stop the whole application, shopper pages included. */
	@Test
	void theApplicationStartsEvenWhenTheFeedFolderCannotBeRead() {
		doThrow(new UncheckedIOException(new IOException("access denied"))).when(jobs).cleanUp();

		assertThatCode(() -> new FeedHousekeeping(jobs).afterStart()).doesNotThrowAnyException();

		var order = inOrder(jobs);
		order.verify(jobs).failInterrupted();
		order.verify(jobs).cleanUp();
	}

}
