import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { checkFeedAction, deleteFeedAction, loadFeedAction, type ActionState } from "@/app/admin/actions";
import { deferred, feedLoad, feedState } from "@/test/fixtures";
import type { FeedState } from "@/types/api";
import { AutoRefresh } from "./AutoRefresh";
import { FeedPanel } from "./FeedPanel";

vi.mock("@/app/admin/actions", () => ({ loadFeedAction: vi.fn(), checkFeedAction: vi.fn(), deleteFeedAction: vi.fn() }));
vi.mock("./AutoRefresh", () => ({ AutoRefresh: vi.fn(() => null) }));

// jsdom has no modal dialogs
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

const load = vi.mocked(loadFeedAction);
const check = vi.mocked(checkFeedAction);
const remove = vi.mocked(deleteFeedAction);
const NOW = "2026-12-28T08:00:00Z";
const file = { loadedAt: "2026-12-28T07:12:00Z", expiresAt: "2026-12-28T13:12:00Z", sizeBytes: 3.9 * 1024 ** 3 };
const button = (name: string) => screen.getByRole("button", { name });
const refreshing = () => vi.mocked(AutoRefresh).mock.lastCall![0].active;
const show = (state: Partial<FeedState>) => render(<FeedPanel title="ข้อมูลจาก feed" state={feedState(state)} now={NOW} />);
/** 63 items wait and there is a file to look them up in. */
const ready = { file, waitingCount: 63, checkableCount: 63, loadRefusal: "ไฟล์ยังไม่หมดอายุ" };

beforeEach(() => {
  [load, check, remove].forEach((action) => action.mockReset());
});

describe("FeedPanel", () => {
  test("without a file it offers the load, and the check says to load first", () => {
    show({ waitingCount: 63, checkableCount: 63, checkRefusal: "ยังไม่มีไฟล์ feed ที่ใช้ได้ โหลดไฟล์ก่อน", deleteRefusal: "ไม่มีไฟล์" });
    expect(screen.getByRole("region", { name: "ข้อมูลจาก feed" })).toHaveTextContent("ไม่มีไฟล์");
    expect(button("โหลดไฟล์ feed")).toBeEnabled();
    expect(button("เช็คข้อมูล")).toBeDisabled();
    expect(button("เช็คข้อมูล")).toHaveAccessibleDescription("รอ 63 รายการ โหลดไฟล์ก่อนจึงเช็คได้");
    expect(screen.queryByRole("button", { name: "ลบไฟล์" })).toBeNull();
  });

  test("says why the load is refused, as the backend words it", () => {
    show({ waitingCount: 63, loadRefusal: "ยังไม่ได้ตั้งค่า FEED_URL", checkRefusal: "ยังไม่มีไฟล์" });
    expect(button("โหลดไฟล์ feed")).toBeDisabled();
    expect(button("โหลดไฟล์ feed")).toHaveAccessibleDescription("ยังไม่ได้ตั้งค่า FEED_URL");
  });

  test("with a file it shows its size, its hours and how long it can still be used", () => {
    show(ready);
    expect(screen.getByText("ไฟล์ใช้ได้อีก 5 ชม. 12 นาที")).toBeInTheDocument();
    expect(screen.getByText("3.9 GB โหลดเมื่อ 14:12 ใช้ได้ถึง 20:12")).toBeInTheDocument();
    expect(screen.getByText("63 รายการยังไม่ได้เช็คกับไฟล์นี้")).toBeInTheDocument();
    expect(button("เช็คข้อมูล")).toBeEnabled();
    expect(button("ลบไฟล์")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "โหลดไฟล์ feed" })).toBeNull();
  });

  test("when every waiting item was looked up it leads to those that still have no price", () => {
    show({ file, waitingCount: 5, checkableCount: 0, checkRefusal: "เช็คครบแล้ว" });
    expect(screen.getByText("เช็คกับไฟล์นี้ครบแล้ว ไม่พบ 5 รายการ เช็คใหม่ได้เมื่อมีไฟล์ใหม่")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ดูรายการที่ยังรอราคา" })).toHaveAttribute("href", "/admin/products?status=PRICE_PENDING");
    expect(screen.queryByRole("button", { name: "เช็คข้อมูล" })).toBeNull();
  });

  test("with nothing waiting there is nothing to check, and a load is possible but not asked for", () => {
    show({ checkRefusal: "ไม่มีรายการที่รอ" });
    expect(screen.getByText("ไม่มีรายการรอข้อมูล")).toBeInTheDocument();
    expect(button("โหลดไฟล์ feed")).toHaveAccessibleDescription("ยังไม่ต้องโหลด เพราะไม่มีรายการรอ");
    expect(screen.queryByRole("button", { name: "เช็คข้อมูล" })).toBeNull();
  });

  test("after a 429 it says when loading is possible again", () => {
    show({ waitingCount: 63, retryAt: "2026-12-28T09:30:00Z", loadRefusal: "429", checkRefusal: "ไม่มีไฟล์" });
    expect(screen.getByText("Shopee จำกัดการโหลด")).toBeInTheDocument();
    expect(button("โหลดไฟล์ feed")).toBeDisabled();
    expect(button("โหลดไฟล์ feed")).toHaveAccessibleDescription("Shopee ให้รอ โหลดใหม่ได้หลัง 16:30 (อีก 1 ชม. 30 นาที)");
  });

  test("says how the last load failed and offers another try, until a file is there", () => {
    const lastLoad = feedLoad({ outcome: "FAILED", message: "หลุด", startedAt: "2026-12-28T07:30:00Z" });
    const { unmount } = show({ waitingCount: 63, lastLoad });
    expect(button("ลองโหลดใหม่")).toHaveAccessibleDescription("ครั้งล่าสุด 14:30 ไม่สำเร็จ: หลุด");
    unmount();
    show({ ...ready, lastLoad });
    expect(screen.queryByText(/ไม่สำเร็จ/)).toBeNull();
  });

  test.each([
    ["LOAD", { waitingCount: 63 }, "กำลังโหลด…", "กำลังโหลดไฟล์"],
    ["CHECK", ready, "กำลังเช็ค…", "กำลังเช็ค"],
  ] as const)("while the job %s runs every button is off and the page goes on reloading", (running, state, label, pill) => {
    show({ ...state, running, loadRefusal: "x", checkRefusal: "x", deleteRefusal: "x" });
    expect(button(label)).toBeInTheDocument();
    expect(screen.getByText(pill, { exact: true })).toBeInTheDocument();
    for (const each of screen.getAllByRole("button", { hidden: false })) {
      expect(each).toBeDisabled();
    }
    expect(refreshing()).toBe(true);
  });

  test("reloads while a file can expire or a 429 wait can end, and rests otherwise", () => {
    show({});
    expect(refreshing()).toBe(false);
    show({ file });
    expect(refreshing()).toBe(true);
    show({ retryAt: file.expiresAt });
    expect(refreshing()).toBe(true);
  });

  test.each([
    ["load", load, "โหลดไฟล์ feed", { waitingCount: 63 }],
    ["check", check, "เช็คข้อมูล", ready],
  ] as const)("while the %s is being asked for no button can be pressed; then a refusal shows", async (_, action, name, state) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    show(state);

    await userEvent.click(button(name));
    for (const each of screen.getAllByRole("button")) {
      expect(each).toBeDisabled();
    }
    answer.resolve({ ok: false, message: "มีงานอื่นรันอยู่" });

    expect(await screen.findByText("มีงานอื่นรันอยู่")).toBeInTheDocument();
    expect(button(name)).toBeEnabled();
    expect(action).toHaveBeenCalledTimes(1);
  });

  test("says nothing beside the button when the job has started: the button itself shows it", async () => {
    load.mockResolvedValue({ ok: true, message: "เริ่มโหลดไฟล์ feed แล้ว" });
    show({ waitingCount: 63 });
    await userEvent.click(button("โหลดไฟล์ feed"));
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("เริ่มโหลดไฟล์ feed แล้ว")).toBeNull();
  });

  test("asks before it deletes the file, and keeps it when told to", async () => {
    show(ready);
    await userEvent.click(button("ลบไฟล์"));
    const dialog = within(screen.getByRole("dialog", { name: "ลบไฟล์ feed ในเครื่อง?" }));
    await userEvent.click(dialog.getByRole("button", { name: "เก็บไว้" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });

  test("deletes the file once confirmed, and shows why it could not", async () => {
    const answer = deferred<ActionState>();
    remove.mockReturnValue(answer.promise);
    show(ready);
    await userEvent.click(button("ลบไฟล์"));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "ลบไฟล์" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button("ลบไฟล์")).toBeDisabled();
    expect(button("เช็คข้อมูล")).toBeDisabled();
    answer.resolve({ ok: false, message: "กำลังเช็คข้อมูลอยู่" });
    expect(await screen.findByText("กำลังเช็คข้อมูลอยู่")).toBeInTheDocument();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
