package com.snapshop.dto.response;

import com.snapshop.enums.ProductStatus;
import java.math.BigDecimal;
import java.util.List;

/**
 * A rule group (กลุ่มตามกฎ) with items waiting for review, and the name groups (กลุ่มตามชื่อ) its items sit in.
 *
 * @param pendingCount  items of this rule group still in REVIEW
 * @param alreadyMerged name groups merged into this rule group before that hold current items, but none of its own
 * @param otherRuleGroups other rule groups that its name groups were merged into
 * @param similarGroups name groups outside this rule group that the user site shows and whose name is similar
 */
public record RuleGroupReviewResponse(String code, String name, int pendingCount, List<NameGroup> nameGroups,
		List<OffCardGroup> alreadyMerged, List<OffCardGroup> otherRuleGroups, List<SimilarGroup> similarGroups) {

	/**
	 * @param mergedIntoCode the rule group this name group was already merged into; null when not merged
	 * @param items          every current item of the name group
	 */
	public record NameGroup(String code, String name, String mergedIntoCode, List<Item> items) {
	}

	/**
	 * @param price  null while unknown
	 * @param inRule   whether the item belongs to this rule group
	 * @param imageUrl the feed's image, else the one an admin uploaded; null when there is neither
	 * @param link     affiliate link, else product link
	 */
	public record Item(long itemId, String displayName, String shopName, BigDecimal price, ProductStatus status,
			boolean inRule, String imageUrl, String link) {
	}

	/**
	 * What the user site shows of a group besides the items of the name groups listed here.
	 *
	 * @param visibleCount how many items that is; the prices are of these
	 * @param minPrice     null when it is none, like maxPrice
	 */
	public record OffCardGroup(String code, String name, int visibleCount, BigDecimal minPrice, BigDecimal maxPrice) {
	}

	/**
	 * @param mergedIntoCode the rule group whose name the user site shows it under; null when not merged
	 * @param visibleCount   items the user site shows; the prices and the image are of these
	 * @param imageUrl       null when none of them has an image
	 */
	public record SimilarGroup(String code, String name, String mergedIntoCode, int visibleCount, BigDecimal minPrice,
			BigDecimal maxPrice, String imageUrl) {
	}

}
