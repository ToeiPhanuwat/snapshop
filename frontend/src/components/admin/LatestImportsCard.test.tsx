import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { importResult } from "@/test/fixtures";
import { LatestImportsCard } from "./LatestImportsCard";

const now = "2026-12-28T08:00:00Z";

test("shows the age of each keyword's data, what the import changed, and warns of an old one", () => {
  const old = importResult({ importedAt: "2026-12-01T03:00:00Z", insertedCount: 1200, priceChangedCount: 3, notInLatestCount: 7 });
  const imports = [
    { code: "EUCERIN", name: "Eucerin", last: null },
    { code: "IPHONE", name: "iPhone", last: old },
    { code: "DRPONG", name: "Dr. PONG", last: importResult({ importedAt: "2026-12-28T03:05:00Z" }) },
  ];
  render(<LatestImportsCard imports={imports} now={now} />);
  const card = within(screen.getByRole("region", { name: "นำเข้าล่าสุดของแต่ละคำค้น" }));
  const [never, iphone, drpong] = card.getAllByRole("listitem");
  expect(never).toHaveTextContent(/^Eucerin.*ยังไม่เคยนำเข้า$/);
  expect(iphone).toHaveTextContent(/27 วันก่อน.*ใหม่ 1,200 · ราคาเปลี่ยน 3 · หายไป 7/);
  expect(within(iphone).getByText("เกิน 7 วัน")).toBeInTheDocument();
  expect(drpong).toHaveTextContent("วันนี้ 10:05");
  expect(within(drpong).queryByText("เกิน 7 วัน")).toBeNull();
  expect(card.getByRole("link", { name: "นำเข้าไฟล์ใหม่ และดูประวัติ" })).toHaveAttribute("href", "/admin/import");
});
