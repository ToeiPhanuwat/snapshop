import { describe, expect, test } from "vitest";
import { backendSearch, brandsIn, filterParams, filtersHref, NO_FILTERS, parseFilters } from "./homeFilters";
import { CATEGORIES } from "@/test/fixtures";

describe("parseFilters", () => {
  test("an empty address means no filters", () => {
    expect(parseFilters({}, CATEGORIES)).toEqual(NO_FILTERS);
  });

  test("reads every filter from the address", () => {
    expect(parseFilters({ q: "sun", category: "BEAUTY", brand: "EUCERIN", offers: "2", sort: "price-desc", page: "3" }, CATEGORIES)).toEqual({
      q: "sun",
      category: "BEAUTY",
      brand: "EUCERIN",
      minOffers: 2,
      sort: "PRICE_DESC",
      page: 2,
    });
    expect(parseFilters({ sort: "price-asc" }, CATEGORIES).sort).toBe("PRICE_ASC");
  });

  test("cuts a search text the backend would refuse", () => {
    expect(parseFilters({ q: "a".repeat(101) }, CATEGORIES).q).toBe("a".repeat(100));
  });

  test("ignores values it does not offer", () => {
    expect(
      parseFilters(
        { q: ["a", "b"], category: "สกินแคร์และความงาม", brand: "NOPE", offers: "9", sort: "toString" },
        CATEGORIES,
      ),
    ).toEqual(NO_FILTERS);
  });

  test("a brand stands on its own, but not under another category", () => {
    expect(parseFilters({ brand: "IPHONE" }, CATEGORIES)).toEqual({ ...NO_FILTERS, brand: "IPHONE" });
    expect(parseFilters({ category: "BEAUTY", brand: "IPHONE" }, CATEGORIES)).toEqual({ ...NO_FILTERS, category: "BEAUTY" });
  });
});

describe("filtersHref", () => {
  test("is the bare home page without filters", () => {
    expect(filtersHref(NO_FILTERS)).toBe("/");
  });

  test("keeps the filters and goes back to page 1", () => {
    const url = new URL(filtersHref({ q: "ครีม", category: "BEAUTY", brand: "DRPONG", minOffers: 3, sort: "PRICE_ASC", page: 4 }), "http://x");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "ครีม",
      category: "BEAUTY",
      brand: "DRPONG",
      offers: "3",
      sort: "price-asc",
    });
    expect(filterParams(NO_FILTERS)).toEqual({ q: undefined, category: undefined, brand: undefined, offers: undefined, sort: undefined });
  });
});

describe("brandsIn", () => {
  test("lists the brands of a category, or all of them", () => {
    expect(brandsIn(CATEGORIES, "GADGET").map((b) => b.name)).toEqual(["iPhone"]);
    expect(brandsIn(CATEGORIES, "").map((b) => b.name)).toEqual(["Dr. PONG", "Eucerin", "iPhone"]);
  });
});

describe("backendSearch", () => {
  test("asks the backend with every filter", () => {
    expect(
      backendSearch(
        { q: " sun ", category: "BEAUTY", brand: "DRPONG", minOffers: 2, sort: "PRICE_ASC", page: 1 },
        CATEGORIES,
      ),
    ).toEqual({ q: "sun", category: "BEAUTY", keyword: "DRPONG", minOffers: 2, sort: "PRICE_ASC", page: 1 });
  });

  test.each([
    ["สกินแคร์และความงาม", "BEAUTY"],
    ["สกินแคร์", "BEAUTY"],
    [" ความงาม ", "BEAUTY"],
    ["ไอที", "GADGET"],
  ])("a search for a category's name (%s) finds everything in it", (q, category) => {
    expect(backendSearch({ ...NO_FILTERS, q }, CATEGORIES)).toMatchObject({ q: "", category });
  });

  test.each(["ความ", "ม", "สกิน", "และ", ""])("part of a category's name (%s) is an ordinary search", (q) => {
    expect(backendSearch({ ...NO_FILTERS, q }, CATEGORIES)).toMatchObject({ q, category: "" });
  });

  test("the name of another category does not override the chosen one", () => {
    expect(backendSearch({ ...NO_FILTERS, q: "ไอที", category: "BEAUTY" }, CATEGORIES)).toMatchObject({
      q: "ไอที",
      category: "BEAUTY",
    });
    expect(backendSearch({ ...NO_FILTERS, q: "ความงาม", category: "BEAUTY" }, CATEGORIES).q).toBe("");
  });
});
