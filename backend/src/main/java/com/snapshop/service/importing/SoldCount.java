package com.snapshop.service.importing;

import java.math.BigDecimal;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * How many a shop has sold, read from the text it shows: {@code 386}, {@code 1.2พัน}, {@code 100พัน+}. A trailing
 * {@code +} means "more than", and counts as the number itself.
 */
public final class SoldCount {

	private static final Pattern SHOWN = Pattern
			.compile("(\\d{1,3}(?:,\\d{3}){1,3}|\\d{1,9})(\\.\\d{1,3})?\\s*(พัน|หมื่น|แสน|ล้าน)?\\s*\\+?");

	private static final Map<String, Long> UNITS = Map.of("พัน", 1_000L, "หมื่น", 10_000L, "แสน", 100_000L,
			"ล้าน", 1_000_000L);

	private SoldCount() {
	}

	/** @return null when there is no text or it is not one of the forms above: unknown is never guessed */
	public static Long of(String text) {
		if (text == null) {
			return null;
		}
		Matcher shown = SHOWN.matcher(text.strip());
		if (!shown.matches()) {
			return null;
		}
		String fraction = shown.group(2) == null ? "" : shown.group(2);
		BigDecimal number = new BigDecimal(shown.group(1).replace(",", "") + fraction);
		long unit = shown.group(3) == null ? 1 : UNITS.get(shown.group(3));
		return number.multiply(BigDecimal.valueOf(unit)).longValue();
	}

}
