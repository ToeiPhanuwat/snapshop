package com.snapshop.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/**
 * Body of POST /api/admin/image-reviews/confirm.
 *
 * @param pictureItemId the item whose uploaded picture is used
 * @param version       the version of that picture the admin saw
 * @param itemIds       the items that use it from now on
 */
public record ConfirmImageReviewRequest(@NotNull Long pictureItemId, @NotNull Integer version,
		@NotEmpty List<@NotNull Long> itemIds) {
}
