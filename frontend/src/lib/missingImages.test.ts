import { describe, expect, test } from "vitest";
import { MISSING_IMAGES } from "@/test/fixtures";
import { completeness, exportJson, missingImagesOf } from "./missingImages";

describe("missingImagesOf", () => {
  test("takes one brand, or all of them together", () => {
    expect(missingImagesOf(MISSING_IMAGES, "EUCERIN")).toEqual({ total: 3, itemIds: ["55"] });
    expect(missingImagesOf(MISSING_IMAGES, "")).toEqual({ total: 1248, itemIds: ["41980403989", "54019453575", "55"] });
    expect(missingImagesOf([], "")).toEqual({ total: 0, itemIds: [] });
  });
});

describe("completeness", () => {
  test.each([
    [1248, 8, "99.3%"],
    [3, 1, "66.6%"],
    [5000, 1, "99.9%"],
    [10, 0, "100%"],
    [4, 4, "0%"],
    [0, 0, "–"],
  ])("of %i items with %i missing is %s", (total, missing, text) => {
    expect(completeness(total, missing)).toBe(text);
  });
});

describe("exportJson", () => {
  test("is a plain list of item ids, on one line or easy to read", () => {
    expect(exportJson(["1", "2"], false)).toBe('["1","2"]');
    expect(exportJson(["1", "2"], true)).toBe('[\n  "1",\n  "2"\n]');
  });
});
