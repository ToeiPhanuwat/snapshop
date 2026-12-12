import { describe, expect, test } from "vitest";
import { pageIndex, pageParam } from "./paging";

describe("pageIndex", () => {
  test.each([
    [undefined, 0],
    ["1", 0],
    ["2", 1],
    ["7", 6],
    ["0", 0],
    ["-3", 0],
    ["abc", 0],
    ["2.9", 1],
  ])("reads ?page=%s as index %i", (value, index) => {
    expect(pageIndex(value)).toBe(index);
  });

  test("ignores a repeated parameter", () => {
    expect(pageIndex(["2", "3"])).toBe(0);
  });
});

describe("pageParam", () => {
  test("numbers pages from 1 and leaves the first one out of the address", () => {
    expect(pageParam(0)).toBeUndefined();
    expect(pageParam(1)).toBe("2");
  });
});
