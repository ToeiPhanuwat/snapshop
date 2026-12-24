package com.snapshop.dto.request;

import java.util.Locale;

/** A group code as an admin types it. */
final class GroupCode {

	private GroupCode() {
	}

	/** The code as it is stored, or null when nothing was typed. */
	static String normalize(String typed) {
		return typed == null || typed.isBlank() ? null : typed.strip().toUpperCase(Locale.ROOT);
	}

}
