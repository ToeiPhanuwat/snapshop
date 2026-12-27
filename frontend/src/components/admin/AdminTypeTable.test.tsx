import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { NO_TYPE_FILTERS } from "@/lib/typeFilters";
import { adminType } from "@/test/fixtures";
import { AdminTypeTable } from "./AdminTypeTable";

const heading = (name: string) => screen.getByRole("columnheader", { name });
const cells = (name: string) =>
  within(screen.getByRole("row", { name: new RegExp(name) })).getAllByRole("cell").map((c) => c.textContent);

test("shows each group with its kind, its counts and whether the user site has it", () => {
  render(
    <AdminTypeTable
      filters={NO_TYPE_FILTERS}
      types={[
        adminType({ code: "PT000130", name: "Cushion", kind: "RULE", activeCount: 1159, visibleCount: 0, status: "HIDDEN" }),
        adminType({ code: "PT000007", name: "Serum 15C", status: "MERGED", mergedIntoCode: "PT000096" }),
        adminType({ code: "PT000001", name: "Sunscreen", activeCount: 3, visibleCount: 2 }),
      ]}
    />,
  );
  expect(cells("Cushion")).toEqual(["PT000130Cushion", "กลุ่มตามกฎ", "1,159", "0", "ไม่แสดง"]);
  expect(cells("Serum")).toEqual(["PT000007Serum 15C", "กลุ่มตามชื่อ", "3", "2", "รวมเข้ากลุ่มอื่นแล้วรวมเข้า PT000096"]);
  expect(cells("Sunscreen")).toEqual(["PT000001Sunscreen", "กลุ่มตามชื่อ", "3", "2", "แสดงบนเว็บ"]);
});

test("the code leads to the items of the group", () => {
  render(<AdminTypeTable filters={NO_TYPE_FILTERS} types={[adminType({ code: "PT000130" })]} />);
  expect(screen.getByRole("link", { name: "PT000130" })).toHaveAttribute("href", "/admin/products?typeCode=PT000130");
});

test("the headings of the name and the numbers sort the list; the sorted one says which way", () => {
  render(<AdminTypeTable filters={{ ...NO_TYPE_FILTERS, name: "a", sort: "ACTIVE_DESC", page: 2 }} types={[adminType()]} />);
  const link = (name: string) => within(heading(name)).getByRole("link").getAttribute("href");
  expect(link("ชื่อกลุ่ม")).toBe("/admin/types?name=a");
  expect(link("รายการปัจจุบัน")).toBe("/admin/types?name=a&sort=ACTIVE_ASC");
  expect(link("แสดงได้")).toBe("/admin/types?name=a&sort=VISIBLE_DESC");
  expect(within(heading("ชนิด")).queryByRole("link")).not.toBeInTheDocument();
  expect(screen.getAllByRole("columnheader").map((h) => h.getAttribute("aria-sort"))).toEqual([null, null, "descending", null, null]);
});

test("says so when no group matches", () => {
  render(<AdminTypeTable filters={NO_TYPE_FILTERS} types={[]} />);
  expect(screen.getByText("ไม่พบกลุ่มที่ตรงกับเงื่อนไข")).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});
