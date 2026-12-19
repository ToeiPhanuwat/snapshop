package com.snapshop.service.feed;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class RetryAfterTest {

	static final Instant NOW = Instant.parse("2026-12-19T12:00:00Z");

	@Test
	void readsSeconds() {
		assertThat(RetryAfter.from(" 1800 ", NOW)).isEqualTo("2026-12-19T12:30:00Z");
	}

	@Test
	void readsAnHttpDate() {
		assertThat(RetryAfter.from("Sun, 20 Dec 2026 01:02:03 GMT", NOW)).isEqualTo("2026-12-20T01:02:03Z");
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = {"", "soon", "-5", "99999999999999999999"})
	void waitsOneHourWhenShopeeDoesNotSayHowLong(String header) {
		assertThat(RetryAfter.from(header, NOW)).isEqualTo("2026-12-19T13:00:00Z");
	}

}
