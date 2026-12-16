package com.snapshop.dto.response;

import com.snapshop.model.enums.ShopType;
import java.math.BigDecimal;

/**
 * An offer shown on the user site.
 *
 * @param displayName {@code namePrefix + nameCore}, the name exactly as the shop wrote it
 * @param link        affiliate link, or the product link when there is no affiliate link
 * @param imageUrl    the feed's image, else the one an admin uploaded; null when there is neither
 * @param soldText    what the shop shows as sold, such as {@code 100พัน+}
 * @param soldCount   {@code soldText} as a number, null when unknown
 * @param listPrice   the shop's own full price; this and the three below come from the feed and are often null
 */
public record ProductResponse(
		long itemId,
		String displayName,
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
		Long soldCount,
		BigDecimal listPrice,
		Integer stock,
		BigDecimal itemRating,
		BigDecimal shopRating) {
}
