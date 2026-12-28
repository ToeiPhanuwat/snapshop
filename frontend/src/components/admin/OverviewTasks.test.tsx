import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Task, TaskState } from "@/lib/overview";
import { OverviewTasks } from "./OverviewTasks";

const task = (state: TaskState, fields: Partial<Task> = {}): Task => ({
  kind: "ITEM_REVIEW",
  title: "REVIEW กลุ่มสินค้า",
  state,
  count: 3,
  unit: "รายการ",
  detail: "รอยืนยันก่อนขึ้นเว็บ",
  href: "/admin/item-review",
  ...fields,
});
const row = () => within(screen.getByRole("region", { name: "งานที่ต้องทำ" })).getByRole("link");

test("each kind of work leads to its page with how much there is of it", () => {
  render(<OverviewTasks tasks={[task("TODO", { count: 1245 })]} />);
  expect(row()).toHaveAttribute("href", "/admin/item-review");
  expect(row()).toHaveTextContent(/REVIEW กลุ่มสินค้า.*รอยืนยันก่อนขึ้นเว็บ.*1,245 รายการ/);
});

test.each(["WAITS", "RUNS"] as const)("work that %s still shows how much and why", (state) => {
  render(<OverviewTasks tasks={[task(state)]} />);
  expect(row()).toHaveTextContent(/รอยืนยันก่อนขึ้นเว็บ.*3 รายการ/);
});

test("a kind with nothing left beside others that wait says so, without the explanation", () => {
  render(<OverviewTasks tasks={[task("DONE", { count: 0 }), task("TODO", { title: "อื่น" })]} />);
  const [done] = within(screen.getByRole("list")).getAllByRole("link");
  expect(done).toHaveTextContent("ไม่มีค้าง");
  expect(done).not.toHaveTextContent("รอยืนยันก่อนขึ้นเว็บ");
});

test("what cannot be read says so and shows no count", () => {
  render(<OverviewTasks tasks={[task("UNKNOWN", { count: 0, detail: "อ่านจำนวนไม่ได้ในตอนนี้" })]} />);
  expect(row()).toHaveTextContent("อ่านจำนวนไม่ได้ในตอนนี้");
  expect(row()).not.toHaveTextContent("รายการ");
  expect(row()).not.toHaveTextContent("ไม่มีค้าง");
});

test("with everything done it points to the next import instead of a list", () => {
  render(<OverviewTasks tasks={[task("DONE"), task("DONE", { kind: "NO_IMAGE" })]} />);
  expect(screen.getByRole("heading", { name: "ทำครบแล้ว" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "นำเข้าไฟล์" })).toHaveAttribute("href", "/admin/import");
  expect(screen.queryByRole("list")).toBeNull();
});
