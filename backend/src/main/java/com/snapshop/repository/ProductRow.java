package com.snapshop.repository;

import com.snapshop.enums.ShopType;
import java.math.BigDecimal;

/**
 * An offer of the user site as stored: the name in its two parts, and what was sold as the text the shop shows.
 *
 * @param link     affiliate link, or the product link when there is no affiliate link
 * @param imageUrl the feed's image, else the one an admin uploaded; null when there is neither
 */
public record ProductRow(
		long itemId,
		String namePrefix,
		String nameCore,
		String shopName,
		ShopType shopType,
		BigDecimal price,
		String soldText,
		String link,
		String productTypeCode,
		String typeName,
		String imageUrl,
		BigDecimal listPrice,
		Integer stock,
		BigDecimal itemRating,
		BigDecimal shopRating) {
}
