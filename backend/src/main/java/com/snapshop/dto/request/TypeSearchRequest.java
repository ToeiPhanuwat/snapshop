package com.snapshop.dto.request;

import com.snapshop.enums.AdminTypeStatus;
import com.snapshop.enums.TypeKind;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
 * Query parameters of GET /api/admin/product-types and its status counts. Every field given must match.
 *
 * @param name part of the group's name
 * @param code the whole group code, in any case
 */
public record TypeSearchRequest(
		@Size(max = 100) String name,
		String code,
		TypeKind kind,
		AdminTypeStatus status,
		AdminTypeSort sort,
		@Min(0) Integer page,
		@Min(1) @Max(100) Integer size) {

	public TypeSearchRequest {
		code = GroupCode.normalize(code);
		sort = sort == null ? AdminTypeSort.NAME_ASC : sort;
		page = page == null ? 0 : page;
		size = size == null ? 25 : size;
	}

}
