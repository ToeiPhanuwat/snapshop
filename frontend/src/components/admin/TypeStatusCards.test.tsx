import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { NO_TYPE_FILTERS } from "@/lib/typeFilters";
import { TypeStatusCards } from "./TypeStatusCards";

const COUNTS = { ON_SITE: 1042, HIDDEN: 78, MERGED: 0 };
const cards = () => screen.getAllByRole("link");
const card = (label: string) => screen.getByRole("link", { name: new RegExp(`^${label}`) });

test("shows every status with its count, also the empty ones, and their sum first", () => {
  render(<TypeStatusCards counts={COUNTS} filters={NO_TYPE_FILTERS} />);
  expect(cards().map((c) => c.textContent)).toEqual(["ทั้งหมด1,120", "แสดงบนเว็บ1,042", "ไม่แสดง78", "รวมเข้ากลุ่มอื่นแล้ว0"]);
});

test("a card filters by its status from the first page, keeping the search, the order and the page size", () => {
  render(<TypeStatusCards counts={COUNTS} filters={{ ...NO_TYPE_FILTERS, name: "a", status: "ON_SITE", sort: "ACTIVE_DESC", page: 3, size: 50 }} />);
  expect(card("ไม่แสดง")).toHaveAttribute("href", "/admin/types?name=a&status=HIDDEN&sort=ACTIVE_DESC&size=50");
  expect(card("ทั้งหมด")).toHaveAttribute("href", "/admin/types?name=a&sort=ACTIVE_DESC&size=50");
});

test("marks the chosen card only", () => {
  const { rerender } = render(<TypeStatusCards counts={COUNTS} filters={NO_TYPE_FILTERS} />);
  const chosen = () => cards().filter((c) => c.getAttribute("aria-current") === "true").map((c) => c.textContent);
  expect(chosen()).toEqual(["ทั้งหมด1,120"]);
  rerender(<TypeStatusCards counts={COUNTS} filters={{ ...NO_TYPE_FILTERS, status: "MERGED" }} />);
  expect(chosen()).toEqual(["รวมเข้ากลุ่มอื่นแล้ว0"]);
});
