import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Brand } from "./Brand";

describe("Brand", () => {
  test("shows the site name with what the site does under it", () => {
    const { container } = render(<Brand />);
    expect(screen.getByRole("link", { name: /Curated Picks/ })).toHaveAttribute("href", "/");
    expect(container).toHaveTextContent("เปรียบเทียบราคาสินค้าชนิดเดียวกันจากหลายร้าน");
    // the lightning mark is decoration, so it says nothing to a screen reader
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
