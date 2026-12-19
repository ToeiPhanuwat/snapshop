package com.snapshop.service.feed;

import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;

/** Reads the Retry-After header of a 429 answer: a number of seconds or an HTTP date. */
final class RetryAfter {

	private static final Duration WHEN_NOT_SAID = Duration.ofHours(1);
	private static final Pattern SECONDS = Pattern.compile("\\d{1,9}");

	private RetryAfter() {
	}

	/** When Shopee may be asked again; one hour from now when the header is missing or cannot be read. */
	static Instant from(String header, Instant now) {
		String text = header == null ? "" : header.strip();
		if (SECONDS.matcher(text).matches()) {
			return now.plusSeconds(Long.parseLong(text));
		}
		try {
			return ZonedDateTime.parse(text, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
		} catch (DateTimeParseException e) {
			return now.plus(WHEN_NOT_SAID);
		}
	}

}
