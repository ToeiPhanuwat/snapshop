import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { feedLoad, feedRun } from "@/test/fixtures";
import type { FeedSyncOutcome } from "@/types/api";
import { FeedHistory } from "./FeedHistory";

const first = { page: 0, size: 25 };
const row = (n = 1) => within(screen.getAllByRole("row")[n]);

describe("FeedHistory", () => {
  test.each<[FeedSyncOutcome, string]>([
    ["DONE", "เสร็จ"],
    ["INCOMPLETE", "ไม่ครบ"],
    ["RATE_LIMITED", "ถูกจำกัด (429)"],
    ["FAILED", "ล้มเหลว"],
  ])("shows a check that ended %s with what it found and how long it took", (outcome, label) => {
    const checks = { items: [feedRun({ outcome, requestedCount: 40, foundCount: 12 })], page: 0, size: 25, total: 1 };
    render(<FeedHistory filters={{ ...first, kind: "checks" }} totals={{ checks: 1, loads: 0 }} checks={checks} />);
    expect(row().getByText(label)).toBeInTheDocument();
    expect(row().getByText("5 นาที")).toBeInTheDocument();
    expect(row().getAllByRole("cell")[2]).toHaveTextContent("12 / 40");
  });

  test("says why a check did not end well, and leaves out the note of one that did", () => {
    const items = [feedRun({ runId: 2, outcome: "FAILED", message: "แอปหยุดกลางทาง" }), feedRun({ message: "เจอ 8/10 รายการ" })];
    render(<FeedHistory filters={{ ...first, kind: "checks" }} totals={{ checks: 2, loads: 0 }} checks={{ items, page: 0, size: 25, total: 2 }} />);
    expect(row(1).getAllByText("แอปหยุดกลางทาง").length).toBeGreaterThan(0);
    expect(screen.queryByText("เจอ 8/10 รายการ")).toBeNull();
  });

  test("a running job has neither a result nor a duration yet", () => {
    const run = feedRun({ outcome: "RUNNING", finishedAt: null, requestedCount: 63, foundCount: 0 });
    render(<FeedHistory filters={{ ...first, kind: "checks" }} totals={{ checks: 1, loads: 0 }} checks={{ items: [run], page: 0, size: 25, total: 1 }} />);
    expect(row().getByText("กำลังทำ")).toBeInTheDocument();
    expect(row().getAllByRole("cell")[2]).toHaveTextContent("— / 63");
    expect(row().getAllByRole("cell")[3]).toHaveTextContent("—");
  });

  test("shows the loads with their size; one that brought no file has none", () => {
    const items = [feedLoad({ fileId: 2, outcome: "RATE_LIMITED", sizeBytes: null, message: "ให้รอ" }), feedLoad()];
    render(<FeedHistory filters={{ ...first, kind: "loads" }} totals={{ checks: 0, loads: 2 }} loads={{ items, page: 0, size: 25, total: 2 }} />);
    expect(screen.getAllByRole("columnheader").map((heading) => heading.textContent)).toEqual(["เริ่มโหลด", "สถานะ", "ขนาด", "ใช้เวลา", "หมายเหตุ"]);
    expect(row(1).getAllByRole("cell")[2]).toHaveTextContent("—");
    expect(row(2).getAllByRole("cell")[2]).toHaveTextContent("3.9 GB");
    expect(row(2).getByText("9 นาที")).toBeInTheDocument();
  });

  test("switches between the two kinds and names how many there are of each", () => {
    render(<FeedHistory filters={{ page: 1, size: 50, kind: "checks" }} totals={{ checks: 58, loads: 39 }} checks={{ items: [feedRun()], page: 1, size: 50, total: 58 }} />);
    const kinds = within(screen.getByRole("navigation", { name: "ประวัติที่แสดง" }));
    expect(kinds.getByRole("link", { name: "เช็คข้อมูล 58" })).toHaveAttribute("aria-current", "true");
    expect(kinds.getByRole("link", { name: "โหลดไฟล์ 39" })).toHaveAttribute("href", "/admin/feed?kind=loads&size=50");
    expect(kinds.getByRole("link", { name: "โหลดไฟล์ 39" })).not.toHaveAttribute("aria-current");
    expect(screen.getByText("กำลังแสดง 51 - 58 จากทั้งหมด 58 ครั้ง")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "100" })).toHaveAttribute("href", "/admin/feed?kind=checks&size=100");
  });

  test("needs no pages for a few, and says when there are none", () => {
    const { rerender } = render(<FeedHistory filters={{ ...first, kind: "checks" }} totals={{ checks: 25, loads: 0 }} checks={{ items: [feedRun()], page: 0, size: 25, total: 25 }} />);
    expect(screen.queryByRole("navigation", { name: "เปลี่ยนหน้า" })).toBeNull();
    expect(screen.queryByText("แสดงต่อหน้า:")).toBeNull();
    expect(screen.queryByText("ยังไม่เคยเช็คข้อมูลจาก feed")).toBeNull();
    rerender(<FeedHistory filters={{ ...first, kind: "loads" }} totals={{ checks: 25, loads: 0 }} loads={{ items: [], page: 0, size: 25, total: 0 }} />);
    expect(screen.getByText("ยังไม่เคยโหลดไฟล์ feed")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    rerender(<FeedHistory filters={{ ...first, kind: "checks" }} totals={{ checks: 0, loads: 0 }} checks={{ items: [], page: 0, size: 25, total: 0 }} />);
    expect(screen.getByText("ยังไม่เคยเช็คข้อมูลจาก feed")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
