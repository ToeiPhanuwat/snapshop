package com.snapshop.dto.response;

/**
 * An item an admin can upload a picture for, with the pictures it has now.
 *
 * @param feedImageUrl     the feed's picture; while there is one, the user site shows it instead of the uploaded one
 * @param uploadedImageUrl the picture an admin uploaded for it or let it use, or null
 * @param sharedCount      other items that show the picture uploaded for this one; a new upload leaves them without
 */
public record ProductImageTargetResponse(
		long itemId,
		String displayName,
		String shopName,
		String typeName,
		String feedImageUrl,
		String uploadedImageUrl,
		int sharedCount) {
}
