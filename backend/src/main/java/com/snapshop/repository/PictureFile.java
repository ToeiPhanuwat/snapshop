package com.snapshop.repository;

import com.snapshop.enums.ImageFormat;

/** The file of the picture that was uploaded for an item. Every upload is a new version. */
public record PictureFile(long itemId, int version, ImageFormat format) {
}
