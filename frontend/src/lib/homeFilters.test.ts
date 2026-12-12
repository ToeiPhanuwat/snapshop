import { describe, expect, test } from "vitest";
import { backendSearch, filterParams, filtersHref, NO_FILTERS, parseFilters } from "./homeFilters";
import { MOCK_CATEGORIES, PRODUCT_CATEGORY } from "./mockCategories";

const OTHER = MOCK_CATEGORIES[1];

describe("parseFilters", () => {
  test("an empty address means no filters", () => {
    expect(parseFilters({})).toEqual(NO_FILTERS);
  });

  test("reads every filter from the address", () => {
    expect(parseFilters({ q: "sun", category: OTHER, offers: "2", sort: "price-desc", page: "3" })).toEqual({
      q: "sun",
      category: OTHER,
      minOffers: 2,
      sort: "PRICE_DESC",
      page: 2,
    });
    expect(parseFilters({ sort: "price-asc" }).sort).toBe("PRICE_ASC");
  });

  test("cuts a search text the backend would refuse", () => {
    expect(parseFilters({ q: "a".repeat(101) }).q).toBe("a".repeat(100));
  });

  test("ignores values it does not offer", () => {
    expect(parseFilters({ q: ["a", "b"], category: "ของเล่น", offers: "9", sort: "toString" })).toEqual(NO_FILTERS);
  });
});

describe("filtersHref", () => {
  test("is the bare home page without filters", () => {
    expect(filtersHref(NO_FILTERS)).toBe("/");
  });

  test("keeps the filters and goes back to page 1", () => {
    const url = new URL(filtersHref({ q: "ครีม", category: OTHER, minOffers: 3, sort: "PRICE_ASC", page: 4 }), "http://x");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "ครีม", category: OTHER, offers: "3", sort: "price-asc" });
    expect(filterParams(NO_FILTERS)).toEqual({ q: undefined, category: undefined, offers: undefined, sort: undefined });
  });
});

describe("backendSearch", () => {
  test("asks the backend with the filters it knows", () => {
    expect(backendSearch({ q: " sun ", category: PRODUCT_CATEGORY, minOffers: 2, sort: "PRICE_ASC", page: 1 })).toEqual({
      q: "sun",
      minOffers: 2,
      sort: "PRICE_ASC",
      page: 1,
    });
  });

  test.each([PRODUCT_CATEGORY, "สกินแคร์", " ความงาม "])("a search for the category's name (%s) finds everything in it", (q) => {
    expect(backendSearch({ ...NO_FILTERS, q })?.q).toBe("");
  });

  test.each(["ความ", "ม", "สกิน", "และ"])("part of the category's name (%s) is an ordinary search", (q) => {
    expect(backendSearch({ ...NO_FILTERS, q })?.q).toBe(q);
  });

  test("a mock category has no products, so there is nothing to ask", () => {
    expect(backendSearch({ ...NO_FILTERS, category: OTHER })).toBeNull();
  });
});
