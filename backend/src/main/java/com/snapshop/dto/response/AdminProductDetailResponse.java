package com.snapshop.dto.response;

import com.snapshop.enums.FeedNeed;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Everything stored about one item. For the admin only: the user site never shows the commission.
 *
 * @param priceSince   when the item's price became current
 * @param priceUntil   when the admin took the item off sale; null while it is on sale
 * @param priceHistory former prices, newest first
 */
public record AdminProductDetailResponse(
		AdminProductResponse product,
		Sales sales,
		Shop shop,
		Groups groups,
		Feed feed,
		Imports imports,
		Instant priceSince,
		Instant priceUntil,
		List<PriceHistoryResponse> priceHistory) {

	/** What only an import file says. Every import that finds the item renews it, so it is as of the latest one. */
	public record Sales(String soldText, BigDecimal commissionRate, BigDecimal commissionAmount) {
	}

	/** @param affiliateUrl null when the import files had none */
	public record Shop(long shopId, String productUrl, String affiliateUrl) {
	}

	/**
	 * @param ruleGroup  null when the item is in none
	 * @param shownUnder the group the user site shows the item under: the rule group its name group was merged into,
	 *                   else the name group
	 */
	public record Groups(String keywordName, Group nameGroup, Group ruleGroup, Group shownUnder) {
	}

	public record Group(String code, String name) {
	}

	/**
	 * @param syncedAt       when the feed last gave something for this price; null when it has not
	 * @param need           what the item still waits for; null when it waits for nothing
	 * @param missedInFileOf when the feed file was loaded that did not have it; null when none was searched
	 */
	public record Feed(Instant syncedAt, FeedNeed need, Instant missedInFileOf, BigDecimal listPrice, Integer stock,
			BigDecimal itemRating, BigDecimal shopRating) {
	}

	/** The latest and the first import that found the item. */
	public record Imports(ImportFile latest, ImportFile first) {
	}

	public record ImportFile(Instant importedAt, String fileName) {
	}

}
