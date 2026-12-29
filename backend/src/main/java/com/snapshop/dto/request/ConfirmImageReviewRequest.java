package com.snapshop.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/**
 * Body of POST /api/admin/image-reviews/confirm.
 *
 * @param pictureItemId the item whose uploaded picture is used
 * @param version       the version of that picture the admin saw
 * @param items         the items that use it from now on
 */
public record ConfirmImageReviewRequest(@NotNull Long pictureItemId, @NotNull Integer version,
		@NotEmpty List<@NotNull @Valid Item> items) {

	/** @param recordedImageUrl the uploaded picture the item was recorded with when the admin saw it, or null */
	public record Item(@NotNull Long itemId, String recordedImageUrl) {
	}

}
