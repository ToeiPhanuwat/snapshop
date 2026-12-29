package com.snapshop.repository;

import com.snapshop.dto.response.AdminProductDetailResponse.Feed;
import com.snapshop.dto.response.AdminProductDetailResponse.Groups;
import com.snapshop.dto.response.AdminProductDetailResponse.Imports;
import com.snapshop.dto.response.AdminProductDetailResponse.Sales;
import com.snapshop.dto.response.AdminProductDetailResponse.Shop;
import java.time.Instant;

/** What is stored about one version of an item besides what {@link AdminProductRow} has. */
public record AdminProductDetailRow(Sales sales, Shop shop, Groups groups, Feed feed, Imports imports,
		Instant priceSince, Instant priceUntil) {
}
