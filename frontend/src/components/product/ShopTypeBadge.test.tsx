import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ShopTypeBadge } from "./ShopTypeBadge";

describe("ShopTypeBadge", () => {
  test.each([
    ["MALL", "Mall"],
    ["PREFERRED", "ร้านแนะนำ"],
    ["REGULAR", "ทั่วไป"],
  ] as const)("names a %s shop %s", (shopType, label) => {
    const { container } = render(<ShopTypeBadge shopType={shopType} />);
    expect(container).toHaveTextContent(label);
  });
});
