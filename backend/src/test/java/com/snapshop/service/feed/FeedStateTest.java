package com.snapshop.service.feed;

import static org.assertj.core.api.Assertions.assertThat;

import com.snapshop.service.feed.FeedState.Job;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class FeedStateTest {

	static final Instant NOW = Instant.parse("2026-12-19T12:00:00Z");
	static final CurrentFeedFile FILE = new CurrentFeedFile(3, NOW.minusSeconds(60), NOW.plusSeconds(60), 10);

	@Test
	void withoutAFileOnlyLoadingIsPossible() {
		FeedState state = new FeedState(true, NOW, null, null, null, 5, 5);

		assertThat(state.loadRefusal()).isNull();
		assertThat(state.checkRefusal()).contains("ยังไม่มีไฟล์ feed");
		assertThat(state.deleteRefusal()).contains("ยังไม่มีไฟล์ feed");
	}

	@Test
	void whileTheFileIsFreshItCanBeCheckedOrDeletedButNotLoadedAgain() {
		FeedState state = new FeedState(true, NOW, FILE, null, null, 5, 5);

		assertThat(state.loadRefusal()).contains("ยังไม่หมดอายุ");
		assertThat(state.checkRefusal()).isNull();
		assertThat(state.deleteRefusal()).isNull();
	}

	@Test
	void aRunningJobStopsEveryButton() {
		for (Job job : Job.values()) {
			FeedState state = new FeedState(true, NOW, FILE, null, job, 5, 5);

			String why = job == Job.LOAD ? "กำลังโหลด" : "กำลังเช็ค";
			assertThat(state.loadRefusal()).contains(why);
			assertThat(state.checkRefusal()).contains(why);
			assertThat(state.deleteRefusal()).contains(why);
		}
	}

	@Test
	void afterA429LoadingWaitsUntilTheGivenTime() {
		assertThat(new FeedState(true, NOW, null, NOW.plusSeconds(1), null, 0, 0).loadRefusal()).contains("429");
		assertThat(new FeedState(true, NOW, null, NOW, null, 0, 0).loadRefusal()).isNull();
	}

	@Test
	void withoutAFeedLinkNothingCanBeLoadedButAStoredFileStillWorks() {
		assertThat(new FeedState(false, NOW, null, null, null, 0, 0).loadRefusal()).contains("FEED_URL");
		assertThat(new FeedState(false, NOW, FILE, null, null, 1, 1).checkRefusal()).isNull();
	}

	@Test
	void saysWhetherNothingWaitsOrEverythingWasCheckedAgainstThisFile() {
		assertThat(new FeedState(true, NOW, FILE, null, null, 0, 0).checkRefusal()).contains("ไม่มีรายการที่รอ");
		assertThat(new FeedState(true, NOW, FILE, null, null, 4, 0).checkRefusal()).contains("เช็คกับไฟล์นี้แล้ว");
	}

}
