package com.snapshop.service.importing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class SoldCountTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = { "0|0", "386|386", "1,234|1234", "100พัน+|100000", "1.2พัน|1200", "3หมื่น+|30000",
			"2.5แสน|250000", "1ล้าน+|1000000", " 5 พัน+ |5000" })
	void readsTheNumberAShopShows(String text, long sold) {
		assertThat(SoldCount.of(text)).isEqualTo(sold);
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = { "", "  ", "พัน", "ขายดี", "1.2k", "-3", "12 ชิ้น", "1.2.3พัน", "9999999999999999999" })
	void isUnknownRatherThanGuessed(String text) {
		assertThat(SoldCount.of(text)).isNull();
	}

}
