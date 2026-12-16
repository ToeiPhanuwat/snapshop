import { describe, expect, test } from "vitest";
import { offer } from "@/test/fixtures";
import { discountPercent, markOffers, maxDiscountPercent } from "./offers";

const marks = (...fields: Parameters<typeof offer>[0][]) =>
  markOffers(fields.map((f, i) => offer({ itemId: i + 1, ...f })));

describe("markOffers", () => {
  test("marks the cheapest and the best seller separately", () => {
    expect(marks({ price: 100, soldCount: 5 }, { price: 120, soldCount: 900 })).toEqual([
      { cheapest: true, bestSeller: false },
      { cheapest: false, bestSeller: true },
    ]);
  });

  test("marks every shop that ties, on price and on sales", () => {
    expect(marks({ price: 100, soldCount: 100000 }, { price: 100, soldCount: 7 }, { price: 130, soldCount: 100000 })).toEqual([
      { cheapest: true, bestSeller: true },
      { cheapest: true, bestSeller: false },
      { cheapest: false, bestSeller: true },
    ]);
  });

  test("names no best seller when nothing is known to have sold", () => {
    expect(marks({ price: 100, soldCount: 0 }, { price: 120, soldCount: null }).map((m) => m.bestSeller)).toEqual([
      false,
      false,
    ]);
  });

  test("marks nothing when there is one offer to compare", () => {
    expect(marks({ price: 100, soldCount: 5 })).toEqual([{ cheapest: false, bestSeller: false }]);
  });
});

describe("discounts", () => {
  test("is the share taken off the shop's full price, rounded", () => {
    expect(discountPercent(306, 736)).toBe(58);
  });

  test("is nothing without a full price above the price", () => {
    expect(discountPercent(306, null)).toBe(0);
    expect(discountPercent(306, 0)).toBe(0);
    expect(discountPercent(306, 306)).toBe(0);
    expect(discountPercent(306, 200)).toBe(0);
  });

  test("the group's is the largest of its offers", () => {
    expect(maxDiscountPercent([offer({ price: 90, listPrice: 100 }), offer({ price: 50, listPrice: 100 })])).toBe(50);
    expect(maxDiscountPercent([offer({ listPrice: null })])).toBe(0);
  });
});
