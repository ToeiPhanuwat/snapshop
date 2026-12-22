import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { NO_PRODUCT_FILTERS } from "@/lib/productFilters";
import { statusCounts } from "@/test/fixtures";
import { ProductStatusCards } from "./ProductStatusCards";

const cards = () => screen.getAllByRole("link");
const card = (label: string) => screen.getByRole("link", { name: new RegExp(`^${label}`) });

test("shows every status with its count, also the empty ones, and their sum first", () => {
  render(<ProductStatusCards counts={statusCounts({ OK: 1487, REVIEW: 7, DISCONTINUED: 2 })} filters={NO_PRODUCT_FILTERS} />);
  expect(cards().map((c) => c.textContent)).toEqual([
    "ทั้งหมด1,496",
    "ปกติ1,487",
    "ไม่อยู่ในรอบล่าสุด0",
    "รอตรวจ7",
    "รอราคาจากฟีด0",
    "สินค้าหมด0",
    "สินค้าทดสอบ0",
    "เลิกขาย2",
  ]);
});

test("a card filters by its status from the first page, keeping the search and the page size", () => {
  const filters = { ...NO_PRODUCT_FILTERS, shop: "a", status: "OK", page: 3, size: 50 } as const;
  render(<ProductStatusCards counts={statusCounts()} filters={filters} />);
  expect(card("รอตรวจ")).toHaveAttribute("href", "/admin/products?shop=a&status=REVIEW&size=50");
  expect(card("ทั้งหมด")).toHaveAttribute("href", "/admin/products?shop=a&size=50");
});

test("marks the chosen card only", () => {
  const { rerender } = render(<ProductStatusCards counts={statusCounts()} filters={NO_PRODUCT_FILTERS} />);
  const chosen = () => cards().filter((c) => c.getAttribute("aria-current") === "true").map((c) => c.textContent);
  expect(chosen()).toEqual(["ทั้งหมด0"]);
  rerender(<ProductStatusCards counts={statusCounts()} filters={{ ...NO_PRODUCT_FILTERS, status: "TEST" }} />);
  expect(chosen()).toEqual(["สินค้าทดสอบ0"]);
});
