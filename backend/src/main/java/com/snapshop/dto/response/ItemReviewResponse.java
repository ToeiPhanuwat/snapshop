package com.snapshop.dto.response;

import com.snapshop.enums.ShopType;
import java.math.BigDecimal;
import java.util.List;

/**
 * A new item whose name group an admin has to check, and the groups it can be in.
 *
 * @param group         the name group the system chose
 * @param similarGroups other name groups the user site shows and whose name is similar, or all others when none is;
 *                      the closest name first
 */
public record ItemReviewResponse(Item item, GroupOnSiteResponse group, List<GroupOnSiteResponse> similarGroups) {

	/**
	 * @param price    null while unknown
	 * @param imageUrl the feed's image, else the one an admin uploaded; null when there is neither
	 * @param link     affiliate link, else product link
	 */
	public record Item(long itemId, String displayName, String shopName, ShopType shopType, BigDecimal price,
			String imageUrl, String link) {
	}

}
