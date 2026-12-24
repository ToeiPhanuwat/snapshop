import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import { PageSizeLinks, TablePagination } from "./TablePagination";

const nav = () => screen.getByRole("navigation", { name: "เปลี่ยนหน้า" });
const numbers = () => within(nav()).getAllByRole("link").map((l) => l.textContent).filter(Boolean);

describe("TablePagination", () => {
  test("says which items are shown", () => {
    const { container, rerender } = render(<TablePagination href={productsHref} filters={{ ...NO_PRODUCT_FILTERS, page: 1 }} total={1583} />);
    expect(container).toHaveTextContent("กำลังแสดง 26 - 50 จากทั้งหมด 1,583 รายการ");
    rerender(<TablePagination href={productsHref} filters={{ ...NO_PRODUCT_FILTERS, page: 1 }} total={30} />);
    expect(container).toHaveTextContent("กำลังแสดง 26 - 30 จากทั้งหมด 30 รายการ");
    rerender(<TablePagination href={productsHref} filters={NO_PRODUCT_FILTERS} total={0} />);
    expect(container).toHaveTextContent("กำลังแสดง 0 - 0 จากทั้งหมด 0 รายการ");
  });

  test.each([
    [0, ["1", "2", "3", "4", "5"]],
    [10, ["9", "10", "11", "12", "13"]],
    [23, ["20", "21", "22", "23", "24"]],
  ])("from page index %i offers the pages around it", (page, offered) => {
    render(<TablePagination href={productsHref} filters={{ ...NO_PRODUCT_FILTERS, page }} total={600} />);
    expect(numbers()).toEqual(offered);
    const current = within(nav()).getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.textContent)).toEqual([String(page + 1)]);
  });

  test("offers only the pages there are", () => {
    render(<TablePagination href={productsHref} filters={NO_PRODUCT_FILTERS} total={26} />);
    expect(numbers()).toEqual(["1", "2"]);
  });

  test("the arrows lead to the neighbouring pages with the same filters, and stop at the ends", () => {
    const filters = { ...NO_PRODUCT_FILTERS, shop: "a", page: 1 };
    const { rerender } = render(<TablePagination href={productsHref} filters={filters} total={75} />);
    expect(screen.getByRole("link", { name: "หน้าก่อนหน้า" })).toHaveAttribute("href", "/admin/products?shop=a");
    expect(screen.getByRole("link", { name: "หน้าถัดไป" })).toHaveAttribute("href", "/admin/products?shop=a&page=3");
    rerender(<TablePagination href={productsHref} filters={{ ...filters, page: 0 }} total={75} />);
    expect(screen.queryByRole("link", { name: "หน้าก่อนหน้า" })).not.toBeInTheDocument();
    rerender(<TablePagination href={productsHref} filters={{ ...filters, page: 2 }} total={75} />);
    expect(screen.queryByRole("link", { name: "หน้าถัดไป" })).not.toBeInTheDocument();
  });
});

test("PageSizeLinks offers the sizes, marks the current one and starts at the first page", () => {
  render(<PageSizeLinks href={productsHref} filters={{ ...NO_PRODUCT_FILTERS, status: "OK", page: 4, size: 50 }} />);
  const links = screen.getAllByRole("link");
  expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
    ["25", "/admin/products?status=OK"],
    ["50", "/admin/products?status=OK&size=50"],
    ["75", "/admin/products?status=OK&size=75"],
    ["100", "/admin/products?status=OK&size=100"],
  ]);
  expect(links.filter((l) => l.getAttribute("aria-current") === "true").map((l) => l.textContent)).toEqual(["50"]);
});
