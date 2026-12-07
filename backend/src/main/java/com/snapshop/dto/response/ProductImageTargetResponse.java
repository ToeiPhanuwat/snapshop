package com.snapshop.dto.response;

/**
 * An item an admin can upload a picture for, with the pictures it has now.
 *
 * @param feedImageUrl     the feed's picture; while there is one, the user site shows it instead of the uploaded one
 * @param uploadedImageUrl the picture an admin uploaded, or null
 */
public record ProductImageTargetResponse(
		long itemId,
		String displayName,
		String shopName,
		String typeName,
		String feedImageUrl,
		String uploadedImageUrl) {
}
