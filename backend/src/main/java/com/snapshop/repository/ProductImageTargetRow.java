package com.snapshop.repository;

/** An item that can take a picture, as stored: the name in its two parts, the pictures it has (or null), and how many others use its own. */
public record ProductImageTargetRow(
		long itemId,
		String namePrefix,
		String nameCore,
		String shopName,
		String typeName,
		String feedImageUrl,
		String uploadedImageUrl,
		int sharedCount) {
}
