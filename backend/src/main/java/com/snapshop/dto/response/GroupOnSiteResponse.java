package com.snapshop.dto.response;

import java.math.BigDecimal;

/**
 * A name group (กลุ่มตามชื่อ) and what the user site shows of it.
 *
 * @param mergedIntoCode the rule group whose name the user site shows it under; null when not merged
 * @param visibleCount   items the user site shows; the prices and the image are of these
 * @param minPrice       null when the site shows none, like maxPrice
 * @param imageUrl       null when none of them has an image
 */
public record GroupOnSiteResponse(String code, String name, String mergedIntoCode, int visibleCount,
		BigDecimal minPrice, BigDecimal maxPrice, String imageUrl) {
}
