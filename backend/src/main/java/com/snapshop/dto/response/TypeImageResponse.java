package com.snapshop.dto.response;

/**
 * The picture shown for a product type, always with the shop it belongs to: a shop's picture is only ever shown
 * named as that shop's (Shopee Affiliate rules, docs/DATA-FLOW.md).
 *
 * @param url      the feed's image link, shown as is
 * @param shopName the shop whose offer the picture comes from
 */
public record TypeImageResponse(String url, String shopName) {
}
