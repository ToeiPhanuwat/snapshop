import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { statusCounts } from "@/test/fixtures";
import { OnSiteCard } from "./OnSiteCard";

test("says how much shoppers see, and leads to what they do not see and why", () => {
  render(<OnSiteCard products={statusCounts({ OK: 1245, REVIEW: 9, PRICE_PENDING: 12, DISCONTINUED: 1 })} groupsOnSite={380} />);
  const card = within(screen.getByRole("region", { name: "บนเว็บตอนนี้" }));
  expect(card.getByText("1,245")).toBeInTheDocument();
  expect(card.getByText("รายการ ใน 380 กลุ่ม")).toBeInTheDocument();
  expect(card.getByRole("link", { name: "ดูเว็บ user" })).toHaveAttribute("href", "/");
  expect(card.getByText("ไม่แสดงบนเว็บ 22 รายการ")).toBeInTheDocument();
  expect(card.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["รอตรวจ9", "รอราคาจากฟีด12", "เลิกขาย1"]);
  expect(card.getByRole("link", { name: /^รอราคาจากฟีด/ })).toHaveAttribute("href", "/admin/products?status=PRICE_PENDING");
});

test("lists no reasons when everything is on the site", () => {
  render(<OnSiteCard products={statusCounts({ OK: 3 })} groupsOnSite={2} />);
  expect(screen.queryByText(/ไม่แสดงบนเว็บ/)).toBeNull();
  expect(screen.queryByRole("list")).toBeNull();
});
