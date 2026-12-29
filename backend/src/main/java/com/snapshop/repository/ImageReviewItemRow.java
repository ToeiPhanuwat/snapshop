package com.snapshop.repository;

import java.math.BigDecimal;

/**
 * An item that needs a picture.
 *
 * @param recordedImageUrl the uploaded picture it is recorded with, or null; the file may no longer exist
 */
public record ImageReviewItemRow(ImageGroupKey group, String typeCode, String typeName, String ruleTypeName,
		long itemId, String namePrefix, String nameCore, String shopName, BigDecimal price, String link,
		String feedImageUrl, String recordedImageUrl) {
}
