package com.snapshop.repository;

import java.math.BigDecimal;

/**
 * An item that needs a picture.
 *
 * @param pictureItemId the item whose uploaded picture this one is recorded with; that picture may no longer exist
 */
public record ImageReviewItemRow(ImageGroupKey group, String typeCode, String typeName, String ruleTypeName,
		long itemId, String namePrefix, String nameCore, String shopName, BigDecimal price, String link,
		String feedImageUrl, Long pictureItemId) {
}
