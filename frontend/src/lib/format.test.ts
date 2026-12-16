// @vitest-environment node
import { describe, expect, test } from "vitest";
import { formatDateTime, formatPrice, formatPriceRange, formatStartingPrice } from "./format";

describe("formatPrice", () => {
  test("shows baht with two decimals and thousands separators", () => {
    expect(formatPrice(1234.5)).toBe("฿1,234.50");
  });

  test("says the price is unknown when there is none", () => {
    expect(formatPrice(null)).toBe("ไม่ทราบราคา");
  });

  test("a zero price is a price, not an unknown one", () => {
    expect(formatPrice(0)).toBe("฿0.00");
  });
});

describe("formatStartingPrice", () => {
  test.each([
    [259, "฿259"],
    [1290, "฿1,290"],
    [35.5, "฿35.50"],
  ])("shows %s as %s", (price, text) => {
    expect(formatStartingPrice(price)).toBe(text);
  });
});

describe("formatPriceRange", () => {
  test("one price when every shop asks the same", () => {
    expect(formatPriceRange(199, 199)).toBe("฿199");
  });

  test("lowest to highest when the shops differ, with satang only where there are some", () => {
    expect(formatPriceRange(199, 1250.5)).toBe("฿199 – ฿1,250.50");
  });
});

describe("formatDateTime", () => {
  test("shows Bangkok time, so a late UTC evening is already the next day", () => {
    expect(formatDateTime("2026-01-01T17:30:00Z")).toBe("2 ม.ค. 2569 00:30");
  });
});
