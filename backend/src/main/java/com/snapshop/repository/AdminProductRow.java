package com.snapshop.repository;

import com.snapshop.enums.AdminProductStatus;
import com.snapshop.enums.ShopType;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * The version of an item the admin list shows, as stored, with the name in its two parts.
 *
 * @param imageUrl the feed's image, else the one an admin uploaded; null when there is neither
 */
public record AdminProductRow(
		long productId,
		long itemId,
		String namePrefix,
		String nameCore,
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
