// The admin's review of uploaded pictures. The backend sends every group that has one, so this also does the
// filtering, counting and paging.

import type { ImageReview, ImageReviewItem, ReviewPicture } from "@/types/api";
import { choiceParam, listHref, pageParams, type AddressParams } from "./listAddress";
import { PAGE_SIZES, pageOf } from "./paging";

/** WAITING = has items without a picture; COMPLETE = has none. */
export const IMAGE_REVIEW_STATUS_LABEL = { WAITING: "รอ REVIEW (กลุ่ม)", COMPLETE: "มีรูปครบแล้ว (กลุ่ม)" };
export type ImageReviewStatus = keyof typeof IMAGE_REVIEW_STATUS_LABEL;

export interface ImageReviewFilters {
  status: ImageReviewStatus;
  /** Counted from 0. */
  page: number;
  size: number;
}

export const NO_IMAGE_REVIEW_FILTERS: ImageReviewFilters = { status: "WAITING", page: 0, size: PAGE_SIZES[0] };

/** Reads the address; a value the page does not offer counts as not given. */
export function parseImageReviewFilters(params: AddressParams): ImageReviewFilters {
  return { status: choiceParam(params, "status", IMAGE_REVIEW_STATUS_LABEL) || "WAITING", ...pageParams(params) };
}

export function imageReviewsHref({ status, page, size }: ImageReviewFilters): string {
  return listHref("/admin/image-review", { status: status === "WAITING" ? "" : status }, { page, size });
}

export function withoutPicture({ feedImageUrl, uploadedImageUrl }: ImageReviewItem): boolean {
  return !feedImageUrl && !uploadedImageUrl;
}

export const missingIn = (review: ImageReview) => review.items.filter(withoutPicture).length;

/** What an item shows beside the picture chosen for its group. The feed's own picture always comes first. */
export type PictureUse = "NONE" | "OTHER" | "THIS" | "FEED";

export function pictureUse(item: ImageReviewItem, chosen: ReviewPicture): PictureUse {
  if (withoutPicture(item)) return "NONE";
  if (item.feedImageUrl) return "FEED";
  return item.uploadedImageUrl === chosen.url ? "THIS" : "OTHER";
}

/**
 * How many items lose their picture when the ticked ones take another: those that use the picture of a ticked item and
 * are not ticked themselves. Some may be in another group, so they are counted by the backend.
 */
export function leftWithout(ticked: ImageReviewItem[], pictures: ReviewPicture[]): number {
  return pictures
    .filter((picture) => ticked.some(({ itemId }) => itemId === picture.itemId))
    .map(({ itemId, url, sharedCount }) => sharedCount - ticked.filter((item) => item.itemId !== itemId && item.uploadedImageUrl === url).length)
    .reduce((sum, count) => sum + count, 0);
}

/** One page of the groups in a status, in the order given; the counts are of both. */
export function listImageReviews(all: ImageReview[], { status, page, size }: ImageReviewFilters) {
  const { WAITING = [], COMPLETE = [] } = Object.groupBy(all, (review): ImageReviewStatus => (missingIn(review) > 0 ? "WAITING" : "COMPLETE"));
  const listed = { WAITING, COMPLETE }[status];
  const shown = pageOf(listed, { page, size });
  return {
    groups: shown.rows,
    page: shown.page,
    total: listed.length,
    counts: { WAITING: WAITING.length, COMPLETE: COMPLETE.length } satisfies Record<ImageReviewStatus, number>,
    /** Items without a picture in all the groups that wait. */
    missing: WAITING.reduce((sum, review) => sum + missingIn(review), 0),
  };
}
