package com.snapshop.dto.response;

import java.util.List;
import java.util.function.Function;

public record PageResponse<T>(List<T> items, int page, int size, long total) {

	/** The same page with each item converted. */
	public <R> PageResponse<R> map(Function<? super T, ? extends R> convert) {
		return new PageResponse<>(items.stream().<R>map(convert).toList(), page, size, total);
	}

}
