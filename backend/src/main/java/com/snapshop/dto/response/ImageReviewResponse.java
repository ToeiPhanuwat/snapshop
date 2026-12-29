package com.snapshop.dto.response;

import java.math.BigDecimal;
import java.util.List;

/**
 * Items of one name group and one rule group, which can all use one uploaded picture.
 *
 * @param ruleTypeName null when the items have no rule group
 * @param pictures     the uploaded pictures to choose from, by item id; never empty
 * @param items        those the user site shows or still can, by item id; never empty
 */
public record ImageReviewResponse(String typeCode, String typeName, String ruleTypeName, List<Picture> pictures,
		List<Item> items) {

	/**
	 * An uploaded picture, named by the item it was uploaded for. That item may no longer be on sale.
	 *
	 * @param sharedCount other items that show it; they are left without once its owner uses another picture
	 */
	public record Picture(long itemId, int version, String url, String shopName, int sharedCount) {
	}

	/**
	 * @param price            null while unknown
	 * @param link             affiliate link, else product link
	 * @param feedImageUrl     the feed's picture; while there is one, the user site shows it instead of an uploaded one
	 * @param uploadedImageUrl the uploaded picture it has, its own or that of another item, or null
	 * @param recordedImageUrl the same, also when the file is gone; a confirmation sends it back
	 */
	public record Item(long itemId, String displayName, String shopName, BigDecimal price, String link,
			String feedImageUrl, String uploadedImageUrl, String recordedImageUrl) {

		public boolean withoutPicture() {
			return feedImageUrl == null && uploadedImageUrl == null;
		}

	}

	/** How many items show no picture at all. */
	public long missingCount() {
		return items.stream().filter(Item::withoutPicture).count();
	}

}
