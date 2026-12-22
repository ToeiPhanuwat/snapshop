package com.snapshop.repository;

/** An item that can take a picture, as stored: the name in its two parts, and the pictures it has (or null). */
public record ProductImageTargetRow(
		long itemId,
		String namePrefix,
		String nameCore,
		String shopName,
		String typeName,
		String feedImageUrl,
		String uploadedImageUrl) {
}
