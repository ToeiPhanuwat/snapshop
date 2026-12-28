import { describe, expect, test } from "vitest";
import { pageIndex, pageOf, pageParam } from "./paging";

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

describe("pageOf", () => {
  const rows = ["a", "b", "c", "d", "e"];

  test("cuts out the rows of the page", () => {
    expect(pageOf(rows, { page: 0, size: 2 })).toEqual({ page: 0, rows: ["a", "b"] });
    expect(pageOf(rows, { page: 1, size: 2 })).toEqual({ page: 1, rows: ["c", "d"] });
    expect(pageOf(rows, { page: 2, size: 2 })).toEqual({ page: 2, rows: ["e"] });
  });

  test("gives the last page when the list has become shorter", () => {
    expect(pageOf(rows, { page: 7, size: 2 })).toEqual({ page: 2, rows: ["e"] });
    expect(pageOf(rows.slice(0, 4), { page: 2, size: 2 })).toEqual({ page: 1, rows: ["c", "d"] });
    expect(pageOf([], { page: 3, size: 2 })).toEqual({ page: 0, rows: [] });
  });
});
