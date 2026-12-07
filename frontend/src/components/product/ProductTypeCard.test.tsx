import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ProductTypeCard } from "./ProductTypeCard";

describe("ProductTypeCard", () => {
  test("links to the product type with its name, shop count and price range", () => {
    render(
      <ProductTypeCard
        type={{ code: "PT000003", name: "Sunscreen 30ml", offerCount: 4, minPrice: 299, maxPrice: 399, image: null }}
      />,
    );
    const card = screen.getByRole("link");
    expect(card).toHaveAttribute("href", "/types/PT000003");
    expect(screen.getByRole("heading", { name: "Sunscreen 30ml" })).toBeInTheDocument();
    expect(card).toHaveTextContent("4 ร้าน");
    expect(card).toHaveTextContent("฿299.00 – ฿399.00");
    expect(card).not.toHaveTextContent("รูปจากร้าน");
  });

  test("names the shop its picture comes from", () => {
    render(
      <ProductTypeCard
        type={{
          code: "PT000003",
          name: "Sunscreen 30ml",
          offerCount: 4,
          minPrice: 299,
          maxPrice: 399,
          image: { url: "https://cf.shopee.co.th/file/a.jpg", shopName: "drpong official" },
        }}
      />,
    );
    expect(screen.getByRole("img", { name: "Sunscreen 30ml" })).toHaveAttribute("src", "https://cf.shopee.co.th/file/a.jpg");
    expect(screen.getByRole("link")).toHaveTextContent("รูปจากร้าน drpong official");
  });
});
