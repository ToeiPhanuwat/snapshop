package com.snapshop.dto.response;

import java.math.BigDecimal;

/**
 * A product type on the user site, with how many shops sell it and the price range.
 *
 * @param categoryName the shop category it is found under
 * @param image picture of the cheapest offer that has one; null when no offer has a picture
 * @param link  where to buy that offer (the cheapest offer when none has a picture)
 */
public record ProductTypeSummaryResponse(String code, String name, String categoryName, int offerCount, BigDecimal minPrice,
		BigDecimal maxPrice, TypeImageResponse image, String link) {
}
