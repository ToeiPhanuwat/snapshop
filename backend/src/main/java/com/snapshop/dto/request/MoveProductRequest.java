package com.snapshop.dto.request;

import jakarta.validation.constraints.NotBlank;

/** The name group an item goes to, its code in any case. */
public record MoveProductRequest(@NotBlank String productTypeCode) {

	public MoveProductRequest {
		productTypeCode = GroupCode.normalize(productTypeCode);
	}

}
