package com.snapshop.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Which page of a history to list, newest first. */
public record HistoryPageRequest(@Min(0) Integer page, @Min(1) @Max(200) Integer size) {

	public HistoryPageRequest {
		page = page == null ? 0 : page;
		size = size == null ? 50 : size;
	}

}
