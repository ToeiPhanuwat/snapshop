// @vitest-environment node
import { describe, expect, test } from "vitest";
import { imageReview, imageReviewItem, reviewPicture } from "@/test/fixtures";
import {
  imageReviewsHref,
  leftWithout,
  listImageReviews,
  NO_IMAGE_REVIEW_FILTERS,
  parseImageReviewFilters,
  pictureUse,
  withoutPicture,
  type ImageReviewFilters,
} from "./imageReview";

const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

describe("the address", () => {
  test("without filters is the bare page: the groups that wait, 25 at a time", () => {
    expect(parseImageReviewFilters({})).toEqual({ status: "WAITING", page: 0, size: 25 });
    expect(imageReviewsHref(NO_IMAGE_REVIEW_FILTERS)).toBe("/admin/image-review");
  });

  test("read back gives the same filters", () => {
    const filters: ImageReviewFilters = { status: "COMPLETE", page: 1, size: 50 };
    expect(parseImageReviewFilters(params(imageReviewsHref(filters)))).toEqual(filters);
  });

  test("a status the page does not offer counts as not given", () => {
    expect(parseImageReviewFilters({ status: "OK" }).status).toBe("WAITING");
  });
});

describe("the picture an item has", () => {
  const picture = reviewPicture(1);

  test.each([
    ["none", {}, "NONE"],
    ["the chosen one", { uploadedImageUrl: picture.url }, "THIS"],
    ["another one", { uploadedImageUrl: "/product-images/9?v=1" }, "OTHER"],
    ["an older version of the chosen one", { uploadedImageUrl: "/product-images/1?v=0" }, "OTHER"],
    ["the feed's", { feedImageUrl: "https://cf/1" }, "FEED"],
    ["the feed's, which the site shows before the chosen one", { feedImageUrl: "https://cf/1", uploadedImageUrl: picture.url }, "FEED"],
  ] as const)("is %s", (_, fields, use) => {
    expect(pictureUse(imageReviewItem(1, fields), picture)).toBe(use);
  });

  test("only an item without any is without a picture", () => {
    expect(withoutPicture(imageReviewItem(1))).toBe(true);
    expect(withoutPicture(imageReviewItem(1, { feedImageUrl: "https://cf/1" }))).toBe(false);
    expect(withoutPicture(imageReviewItem(1, { uploadedImageUrl: picture.url }))).toBe(false);
  });
});

describe("items left without a picture when the ticked ones take another", () => {
  const used = (itemId: number, pictureOf: number) => imageReviewItem(itemId, { uploadedImageUrl: `/product-images/${pictureOf}?v=1` });
  const pictures = [reviewPicture(1), reviewPicture(2, { sharedCount: 77 }), reviewPicture(3, { sharedCount: 5 })];

  test("are none when no ticked item has a picture of its own", () => {
    expect(leftWithout([], pictures)).toBe(0);
    expect(leftWithout([imageReviewItem(4), used(5, 2)], pictures)).toBe(0);
  });

  test("are those that use the picture of a ticked item", () => {
    expect(leftWithout([used(2, 2)], pictures)).toBe(77);
    expect(leftWithout([used(2, 2), used(3, 3)], pictures)).toBe(82);
  });

  test("are not those that are ticked themselves", () => {
    expect(leftWithout([used(2, 2), used(5, 2), used(6, 2), used(7, 3), imageReviewItem(8)], pictures)).toBe(75);
  });
});

describe("listImageReviews", () => {
  const cushion = imageReview();
  const serum = imageReview({ typeCode: "PT000040", items: [imageReviewItem(8), imageReviewItem(9, { uploadedImageUrl: "/x" })] });
  const toner = imageReview({ typeCode: "PT000050", items: [imageReviewItem(7, { feedImageUrl: "https://cf/7" })] });
  const all = [cushion, serum, toner];

  test("splits the groups by whether any item is without a picture, in the order given", () => {
    const waiting = listImageReviews(all, NO_IMAGE_REVIEW_FILTERS);
    expect(waiting).toEqual({ groups: [cushion, serum], total: 2, page: 0, counts: { WAITING: 2, COMPLETE: 1 }, missing: 4 });
    expect(listImageReviews(all, { ...NO_IMAGE_REVIEW_FILTERS, status: "COMPLETE" })).toMatchObject({ groups: [toner], total: 1 });
  });

  test("counts nothing when no picture was uploaded", () => {
    expect(listImageReviews([], NO_IMAGE_REVIEW_FILTERS)).toEqual({ groups: [], total: 0, page: 0, counts: { WAITING: 0, COMPLETE: 0 }, missing: 0 });
  });

  test("gives one page, and the last one when the list has become shorter", () => {
    expect(listImageReviews(all, { status: "WAITING", page: 1, size: 1 })).toMatchObject({ groups: [serum], total: 2, page: 1 });
    expect(listImageReviews([cushion], { status: "WAITING", page: 1, size: 1 })).toMatchObject({ groups: [cushion], page: 0 });
  });
});
