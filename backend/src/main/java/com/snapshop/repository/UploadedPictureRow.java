package com.snapshop.repository;

import com.snapshop.enums.ImageFormat;

/** A picture that was uploaded for an item, with the group and shop of the item's newest version. */
public record UploadedPictureRow(ImageGroupKey group, long itemId, int version, ImageFormat format, String url,
		String shopName) {
}
