package com.snapshop.dto.request;

import com.snapshop.enums.AdminProductStatus;
import com.snapshop.enums.ShopType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.Locale;

/**
 * Query parameters of GET /api/admin/products and its status counts. Every field given must match.
 *
 * @param name     part of the full name
 * @param shop     part of the shop's name
 * @param itemId   the whole item id
 * @param typeCode the whole group code, in any case
 */
public record AdminProductSearchRequest(
		@Size(max = 100) String name,
		@Size(max = 100) String shop,
		Long itemId,
		String typeCode,
		ShopType shopType,
		AdminProductStatus status,
		@Min(0) Integer page,
		@Min(1) @Max(200) Integer size) {

	public AdminProductSearchRequest {
		typeCode = typeCode == null || typeCode.isBlank() ? null : typeCode.strip().toUpperCase(Locale.ROOT);
		page = page == null ? 0 : page;
		size = size == null ? 50 : size;
	}

}
