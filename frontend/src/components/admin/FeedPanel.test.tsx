import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { checkFeedAction, deleteFeedAction, loadFeedAction, type ActionState } from "@/app/admin/actions";
import { deferred, feedRun, feedState } from "@/test/fixtures";
import type { FeedSyncOutcome } from "@/types/api";
import { AutoRefresh } from "./AutoRefresh";
import { FeedPanel } from "./FeedPanel";

vi.mock("@/app/admin/actions", () => ({ loadFeedAction: vi.fn(), checkFeedAction: vi.fn(), deleteFeedAction: vi.fn() }));
vi.mock("./AutoRefresh", () => ({ AutoRefresh: vi.fn(() => null) }));

const load = vi.mocked(loadFeedAction);
const check = vi.mocked(checkFeedAction);
const remove = vi.mocked(deleteFeedAction);
const loadButton = () => screen.getByRole("button", { name: /โหลดไฟล์ feed/ });
const checkButton = () => screen.getByRole("button", { name: /เช็คข้อมูลจาก feed/ });
const deleteButton = () => screen.getByRole("button", { name: /ลบไฟล์ feed/ });
const file = { loadedAt: "2026-12-19T03:00:00Z", expiresAt: "2026-12-19T09:00:00Z", sizeBytes: 5 * 1024 * 1024 };
const refreshing = () => vi.mocked(AutoRefresh).mock.lastCall![0].active;

beforeEach(() => {
  [load, check, remove].forEach((action) => action.mockReset());
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FeedPanel", () => {
  test("greys out exactly the buttons the backend refuses and says why", () => {
    render(<FeedPanel state={feedState({ checkRefusal: "ยังไม่มีไฟล์ feed", deleteRefusal: "ยังไม่มีไฟล์ feed" })} />);
    expect(loadButton()).toBeEnabled();
    expect(checkButton()).toBeDisabled();
    expect(deleteButton()).toBeDisabled();
    expect(checkButton()).toHaveAccessibleDescription("ยังไม่มีไฟล์ feed");
    expect(loadButton()).not.toHaveAccessibleDescription();
  });

  test("names what each button does while nothing runs", () => {
    render(<FeedPanel state={feedState()} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "โหลดไฟล์ feed", "เช็คข้อมูลจาก feed", "ลบไฟล์ feed",
    ]);
  });

  test("shows the stored file, when it expires and how many items wait", () => {
    render(<FeedPanel state={feedState({ file, loadRefusal: "ยังไม่หมดอายุ", waitingCount: 12, checkableCount: 4 })} />);
    expect(loadButton()).toBeDisabled();
    expect(screen.getByText("ไฟล์ในเครื่อง").nextSibling).toHaveTextContent(/10:00.*5\.0 MB/);
    expect(screen.getByText("หมดอายุ").nextSibling).toHaveTextContent("16:00");
    expect(screen.getByText("รายการที่รอ").nextSibling).toHaveTextContent("12 (ยังไม่เช็คกับไฟล์นี้ 4)");
  });

  test("without a file it only counts the waiting items", () => {
    render(<FeedPanel state={feedState({ waitingCount: 12, checkableCount: 12 })} />);
    expect(screen.getByText("ไฟล์ในเครื่อง").nextSibling).toHaveTextContent("ไม่มี");
    expect(screen.queryByText("หมดอายุ")).not.toBeInTheDocument();
    expect(screen.getByText("รายการที่รอ").nextSibling?.textContent).toBe("12");
  });

  test("after a 429 it says when loading is possible again", () => {
    render(<FeedPanel state={feedState({ retryAt: "2026-12-19T05:30:00Z", loadRefusal: "429" })} />);
    expect(screen.getByText("โหลดใหม่ได้หลัง").nextSibling).toHaveTextContent("12:30");
  });

  test("shows how the last load ended, unless it ended well", () => {
    const lastLoad = { startedAt: file.loadedAt, finishedAt: file.loadedAt, outcome: "FAILED" as const, message: "หลุด" };
    const { rerender } = render(<FeedPanel state={feedState({ lastLoad })} />);
    expect(screen.getByText("โหลดครั้งล่าสุด").nextSibling).toHaveTextContent("ล้มเหลว หลุด");

    rerender(<FeedPanel state={feedState({ lastLoad: { ...lastLoad, outcome: "DONE" } })} />);
    expect(screen.queryByText("โหลดครั้งล่าสุด")).not.toBeInTheDocument();
  });

  test.each([
    ["LOAD", "กำลังโหลดไฟล์ feed…"],
    ["CHECK", "กำลังเช็คข้อมูลจาก feed…"],
  ] as const)("names the running job %s on its button and keeps reloading", (running, label) => {
    render(<FeedPanel state={feedState({ running, loadRefusal: "x", checkRefusal: "x", deleteRefusal: "x" })} />);
    expect(screen.getByRole("button", { name: label })).toBeDisabled();
    expect(refreshing()).toBe(true);
  });

  test("reloads while a file can expire or a 429 wait can end, and rests otherwise", () => {
    const { rerender } = render(<FeedPanel state={feedState()} />);
    expect(refreshing()).toBe(false);
    rerender(<FeedPanel state={feedState({ file })} />);
    expect(refreshing()).toBe(true);
    rerender(<FeedPanel state={feedState({ retryAt: file.expiresAt })} />);
    expect(refreshing()).toBe(true);
  });

  test.each([
    ["load", load, loadButton],
    ["check", check, checkButton],
    ["delete", remove, deleteButton],
  ] as const)("while %s is being asked for, no button can be pressed; then the answer shows", async (_, action, button) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    render(<FeedPanel state={feedState({ file })} />);

    await userEvent.click(button());
    for (const b of screen.getAllByRole("button")) {
      expect(b).toBeDisabled();
    }
    answer.resolve({ ok: false, message: "มีงานอื่นรันอยู่" });

    expect(await screen.findByText("มีงานอื่นรันอยู่")).toBeInTheDocument();
    expect(button()).toBeEnabled();
    expect(action).toHaveBeenCalledTimes(1);
  });

  test("keeps the file when the admin does not confirm the delete", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    render(<FeedPanel state={feedState({ file })} />);
    await userEvent.click(deleteButton());
    expect(window.confirm).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
  });

  test("says no look-up has run yet", () => {
    render(<FeedPanel state={feedState()} />);
    expect(screen.getByText("ยังไม่เคยเช็คข้อมูลจาก feed")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test.each<[FeedSyncOutcome, string]>([
    ["RUNNING", "กำลังทำ"],
    ["DONE", "เสร็จ"],
    ["INCOMPLETE", "ไม่ครบ"],
    ["RATE_LIMITED", "ถูกจำกัด (429)"],
    ["FAILED", "ล้มเหลว"],
  ])("shows a look-up that ended %s with its counts and note", (outcome, label) => {
    const checks = [feedRun({ outcome, requestedCount: 40, foundCount: 12, message: "หมายเหตุ" })];
    render(<FeedPanel state={feedState({ checks })} />);
    const row = within(screen.getAllByRole("row")[1]);
    for (const text of [label, "40", "12", "หมายเหตุ"]) {
      expect(row.getByText(text)).toBeInTheDocument();
    }
  });

  test("lists only the five latest look-ups", () => {
    const checks = Array.from({ length: 7 }, (_, i) => feedRun({ runId: 7 - i, message: `run ${7 - i}` }));
    render(<FeedPanel state={feedState({ checks })} />);
    expect(screen.getAllByRole("row")).toHaveLength(1 + 5);
    expect(screen.getByText("run 3")).toBeInTheDocument();
    expect(screen.queryByText("run 2")).not.toBeInTheDocument();
  });
});
