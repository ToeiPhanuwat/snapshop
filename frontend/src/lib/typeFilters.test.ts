import { describe, expect, test } from "vitest";
import { hasTypeSearch, NO_TYPE_FILTERS, parseTypeFilters, sortBy, typesHref, type TypeFilters } from "./typeFilters";

const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

describe("parseTypeFilters", () => {
  test("an empty address lists every group by name, 25 at a time", () => {
    expect(parseTypeFilters({})).toEqual(NO_TYPE_FILTERS);
    expect(NO_TYPE_FILTERS).toMatchObject({ sort: "NAME_ASC", size: 25 });
  });

  test("reads every filter from the address, without the spaces around it", () => {
    expect(
      parseTypeFilters({
        name: " lip mask ",
        code: " pt000113 ",
        kind: "RULE",
        status: "MERGED",
        sort: "VISIBLE_ASC",
        page: "3",
        size: "75",
      }),
    ).toEqual({ name: "lip mask", code: "PT000113", kind: "RULE", status: "MERGED", sort: "VISIBLE_ASC", page: 2, size: 75 });
  });

  test("ignores values the page does not offer or the backend would refuse", () => {
    expect(
      parseTypeFilters({ name: ["a", "b"], kind: "E", status: "toString", sort: "name", page: "-1", size: "30" }),
    ).toEqual(NO_TYPE_FILTERS);
    expect(parseTypeFilters({ name: "a".repeat(101) }).name).toBe("a".repeat(100));
  });
});

describe("typesHref", () => {
  test("is the bare page without filters", () => {
    expect(typesHref(NO_TYPE_FILTERS)).toBe("/admin/types");
  });

  test.each(["NAME_ASC", "NAME_DESC", "ACTIVE_ASC", "ACTIVE_DESC", "VISIBLE_ASC", "VISIBLE_DESC"] as const)(
    "an address read back gives the same filters, sorted by %s",
    (sort) => {
      const filters: TypeFilters = { name: "ครีม & เจล", code: "PT000001", kind: "NAME", status: "HIDDEN", sort, page: 4, size: 100 };
      expect(parseTypeFilters(params(typesHref(filters)))).toEqual(filters);
    },
  );
});

describe("hasTypeSearch", () => {
  test("is about what narrows the list, not about its order or pages", () => {
    expect(hasTypeSearch({ ...NO_TYPE_FILTERS, sort: "ACTIVE_DESC", page: 2, size: 100 })).toBe(false);
    for (const narrowed of [{ name: "a" }, { code: "PT000001" }, { kind: "RULE" }, { status: "HIDDEN" }] as const) {
      expect(hasTypeSearch({ ...NO_TYPE_FILTERS, ...narrowed })).toBe(true);
    }
  });
});

describe("sortBy", () => {
  test.each([
    // column, order now, how the column is sorted, order after a click
    ["NAME", "ACTIVE_DESC", undefined, "NAME_ASC"],
    ["NAME", "NAME_ASC", "ascending", "NAME_DESC"],
    ["NAME", "NAME_DESC", "descending", "NAME_ASC"],
    ["ACTIVE", "NAME_ASC", undefined, "ACTIVE_DESC"],
    ["ACTIVE", "ACTIVE_DESC", "descending", "ACTIVE_ASC"],
    ["ACTIVE", "ACTIVE_ASC", "ascending", "ACTIVE_DESC"],
    ["VISIBLE", "ACTIVE_ASC", undefined, "VISIBLE_DESC"],
    ["VISIBLE", "VISIBLE_DESC", "descending", "VISIBLE_ASC"],
  ] as const)("%s in a list by %s is sorted %s, and a click gives %s", (column, sort, sorted, after) => {
    const filters: TypeFilters = { ...NO_TYPE_FILTERS, name: "a", status: "ON_SITE", sort, page: 3, size: 50 };
    expect(sortBy(column, filters)).toEqual({ sorted, next: { ...filters, sort: after, page: 0 } });
  });
});
