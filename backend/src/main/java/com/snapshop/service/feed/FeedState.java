package com.snapshop.service.feed;

import java.time.Instant;

/**
 * The feed at one moment, and what an admin may do with it. The same rules refuse a request and grey out the button,
 * so the two never disagree. A refusal is the reason in Thai; null means allowed.
 *
 * @param enabled   a feed link is configured
 * @param file      the stored file, null when there is none to use
 * @param retryAt   the time Shopee last told us to wait until, null when it never did
 * @param running   the job in progress, null when there is none
 * @param waiting   items that still need something from the feed
 * @param checkable those not yet looked up in {@code file}
 */
public record FeedState(boolean enabled, Instant now, CurrentFeedFile file, Instant retryAt, Job running, long waiting,
		long checkable) {

	public enum Job {
		LOAD("กำลังโหลดไฟล์ feed อยู่ รอให้เสร็จก่อน"),
		CHECK("กำลังเช็คข้อมูลจาก feed อยู่ รอให้เสร็จก่อน");

		private final String busy;

		Job(String busy) {
			this.busy = busy;
		}
	}

	private static final String NO_FILE = "ยังไม่มีไฟล์ feed ที่ใช้ได้ โหลดไฟล์ก่อน";

	public boolean rateLimited() {
		return retryAt != null && retryAt.isAfter(now);
	}

	public String loadRefusal() {
		if (running != null) {
			return running.busy;
		}
		if (!enabled) {
			return "ยังไม่ได้ตั้งค่า FEED_URL";
		}
		if (file != null) {
			return "ไฟล์ feed ยังไม่หมดอายุ ใช้ไฟล์เดิมเช็คได้ หรือลบก่อนแล้วจึงโหลดใหม่";
		}
		return rateLimited() ? "Shopee จำกัดการโหลด (429) ยังไม่ถึงเวลาที่โหลดใหม่ได้" : null;
	}

	public String checkRefusal() {
		String refusal = deleteRefusal();
		if (refusal != null) {
			return refusal;
		}
		if (waiting == 0) {
			return "ไม่มีรายการที่รอข้อมูลจาก feed";
		}
		return checkable == 0 ? "รายการที่รอเช็คกับไฟล์นี้แล้ว ไม่พบข้อมูล ต้องรอไฟล์ใหม่" : null;
	}

	public String deleteRefusal() {
		if (running != null) {
			return running.busy;
		}
		return file == null ? NO_FILE : null;
	}

}
