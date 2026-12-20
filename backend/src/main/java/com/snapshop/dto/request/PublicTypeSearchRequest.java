package com.snapshop.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
 * Query parameters of GET /api/product-types.
 *
 * @param category code of a shop category (BEAUTY); null for all
 * @param keyword  code of a search keyword (DRPONG); null for all
 */
public record PublicTypeSearchRequest(
		@Size(max = 100) String q,
		String category,
		String keyword,
		@Min(0) Integer page,
		@Min(1) @Max(100) Integer size,
		@Min(0) Integer minOffers,
		TypeSort sort) {

	public PublicTypeSearchRequest {
		page = page == null ? 0 : page;
		size = size == null ? 24 : size;
		minOffers = minOffers == null ? 0 : minOffers;
		sort = sort == null ? TypeSort.RECOMMENDED : sort;
	}

}
