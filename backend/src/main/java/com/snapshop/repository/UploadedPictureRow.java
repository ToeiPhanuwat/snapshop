package com.snapshop.repository;

/**
 * A picture that was uploaded for an item, with the group and shop of the item's newest version.
 *
 * @param sharedCount other items that show it
 */
public record UploadedPictureRow(ImageGroupKey group, PictureFile file, String url, String shopName, int sharedCount) {
}
