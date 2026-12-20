package com.snapshop.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/admin/keywords.
 *
 * @param code         fixed for good once items are imported under it, e.g. EUCERIN
 * @param name         what the sites show, e.g. Eucerin
 * @param categoryCode the shop category it belongs to, e.g. BEAUTY
 */
public record AddKeywordRequest(
		@NotNull @Pattern(regexp = "[A-Z0-9_]{1,32}") String code,
		@NotBlank @Size(max = 60) String name,
		@NotBlank String categoryCode) {
}
