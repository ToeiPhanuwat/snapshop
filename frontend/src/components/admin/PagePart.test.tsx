import { act, fireEvent, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { startTransition } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { deferred } from "@/test/fixtures";
import { PartContent } from "./PagePart";

const refresh = vi.fn();
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh }) }));

const log = vi.spyOn(console, "error");

beforeEach(() => {
  log.mockReset();
});

afterEach(() => {
  refresh.mockReset();
});

test("shows the part once its data is read", async () => {
  render(await PartContent({ title: "ประวัติ", children: async () => <p>58 ครั้ง</p> }));
  expect(screen.getByText("58 ครั้ง")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("says in the part's own place that it cannot be read, logs why, and reads again on demand", async () => {
  const failure = new Error("Backend 500 for /api/admin/feed: DB ล่ม");
  render(await PartContent({ title: "ข้อมูลจาก feed", children: () => Promise.reject(failure) }));
  expect(screen.getByRole("heading", { name: "ข้อมูลจาก feed" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("อ่านส่วนนี้ไม่ได้ในตอนนี้ ส่วนอื่นใช้ได้ตามปกติ");
  expect(screen.queryByText(/Backend 500/)).toBeNull();
  expect(log).toHaveBeenCalledWith(failure);

  const data = deferred<void>();
  refresh.mockImplementation(() => startTransition(() => data.promise));
  const again = screen.getByRole("button", { name: "ลองใหม่" });
  await act(async () => fireEvent.click(again));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(again).toBeDisabled();
  await act(async () => data.resolve());
  expect(again).toBeEnabled();
});

test("lets a redirect through", async () => {
  await expect(PartContent({ title: "ประวัติ", children: async () => redirect("/admin/feed?page=2") })).rejects.toThrow("NEXT_REDIRECT");
  expect(log).not.toHaveBeenCalled();
});
