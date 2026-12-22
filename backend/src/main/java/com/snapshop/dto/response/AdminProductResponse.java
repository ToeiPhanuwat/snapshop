package com.snapshop.dto.response;

import com.snapshop.enums.AdminProductStatus;
import com.snapshop.enums.ShopType;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * An item as the admin sees it, on sale or discontinued, including whether users can see it.
 *
 * @param imageUrl the feed's image, else the one an admin uploaded; null when there is neither
 */
public record AdminProductResponse(
		long productId,
		long itemId,
		String displayName,
		String shopName,
		ShopType shopType,
		BigDecimal price,
		AdminProductStatus status,
		String productTypeCode,
		String typeName,
		boolean onUserSite,
		Instant lastSeenAt,
		String link,
		String imageUrl) {
}
