import { describe, expect, test } from "vitest";
import { hasSearch, NO_PRODUCT_FILTERS, parseProductFilters, productsHref } from "./productFilters";

const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

describe("parseProductFilters", () => {
  test("an empty address lists everything, 25 at a time", () => {
    expect(parseProductFilters({})).toEqual(NO_PRODUCT_FILTERS);
    expect(NO_PRODUCT_FILTERS.size).toBe(25);
  });

  test("reads every filter from the address, without the spaces around it", () => {
    expect(
      parseProductFilters({
        name: " lip mask ",
        shop: " Shop A ",
        itemId: " 40381629969 ",
        typeCode: " pt000113 ",
        shopType: "MALL",
        status: "DISCONTINUED",
        page: "3",
        size: "75",
      }),
    ).toEqual({
      name: "lip mask",
      shop: "Shop A",
      itemId: "40381629969",
      typeCode: "PT000113",
      shopType: "MALL",
      status: "DISCONTINUED",
      page: 2,
      size: 75,
    });
  });

  test("ignores values the page does not offer or the backend would refuse", () => {
    expect(
      parseProductFilters({ name: ["a", "b"], itemId: "12x", shopType: "BIG", status: "toString", page: "-1", size: "30" }),
    ).toEqual(NO_PRODUCT_FILTERS);
    expect(parseProductFilters({ itemId: "1".repeat(19) }).itemId).toBe("");
    expect(parseProductFilters({ name: "a".repeat(101), shop: "b".repeat(101) })).toMatchObject({
      name: "a".repeat(100),
      shop: "b".repeat(100),
    });
  });
});

describe("productsHref", () => {
  test("is the bare page without filters", () => {
    expect(productsHref(NO_PRODUCT_FILTERS)).toBe("/admin/products");
  });

  test("an address read back gives the same filters", () => {
    const filters = {
      name: "ครีม & เจล",
      shop: "Shop A",
      itemId: "42",
      typeCode: "PT000001",
      shopType: "REGULAR",
      status: "OK",
      page: 4,
      size: 100,
    } as const;
    expect(params(productsHref(filters))).toMatchObject({ name: "ครีม & เจล", page: "5", size: "100" });
    expect(parseProductFilters(params(productsHref(filters)))).toEqual(filters);
  });
});

describe("hasSearch", () => {
  test("is about what narrows the list, not about how it is paged", () => {
    expect(hasSearch(NO_PRODUCT_FILTERS)).toBe(false);
    expect(hasSearch({ ...NO_PRODUCT_FILTERS, page: 2, size: 100 })).toBe(false);
    expect(hasSearch({ ...NO_PRODUCT_FILTERS, status: "OK" })).toBe(true);
    expect(hasSearch({ ...NO_PRODUCT_FILTERS, shop: "a" })).toBe(true);
  });
});
