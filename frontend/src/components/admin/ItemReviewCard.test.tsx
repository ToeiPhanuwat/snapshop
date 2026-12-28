import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { confirmItemReviewAction, saleAction, type ActionState } from "@/app/admin/actions";
import { deferred, itemReview, similarGroup } from "@/test/fixtures";
import type { ItemReview } from "@/types/api";
import { AdminNoticeProvider } from "./AdminNotice";
import { ItemReviewCard } from "./ItemReviewCard";

vi.mock("@/app/admin/actions", () => ({ confirmItemReviewAction: vi.fn(), saleAction: vi.fn() }));

const confirm = vi.mocked(confirmItemReviewAction);
const sale = vi.mocked(saleAction);
const show = (fields: Partial<ItemReview> = {}) =>
  render(
    <AdminNoticeProvider>
      <ItemReviewCard review={itemReview(fields)} />
    </AdminNoticeProvider>,
  );
const button = (name: string) => screen.getByRole("button", { name });
const option = (name: RegExp) => screen.getByRole("radio", { name });
const sent = (action: typeof confirm) => Object.fromEntries(action.mock.lastCall![1]);
const many = (count: number) => Array.from({ length: count }, (_, i) => similarGroup({ code: `PT0001${10 + i}`, name: `Cushion NO.${10 + i}` }));

beforeEach(() => {
  confirm.mockReset().mockResolvedValue({ ok: true, message: "ยืนยันกลุ่มแล้ว ขึ้นเว็บแล้ว" });
  sale.mockReset().mockResolvedValue({ ok: true, message: "บันทึกว่าเลิกขายแล้ว" });
});

describe("ItemReviewCard", () => {
  test("shows the item and the group the system chose, already picked", () => {
    show();
    const card = within(screen.getByRole("article", { name: "Dr.PONG Cushion NO.03 30g" }));
    expect(card.getByText("57")).toBeInTheDocument();
    expect(card.getByText("฿290.00")).toBeInTheDocument();
    expect(card.getByRole("link", { name: "เปิดลิงก์ Shopee" })).toHaveAttribute("href", "https://s.shopee.co.th/a57");
    expect(option(/^Cushion NO\.01 15g/)).toBeChecked();
    expect(card.getByText("ระบบเลือกให้")).toBeInTheDocument();
    expect(card.getByText("2 รายการบนเว็บ · ฿100.00 – ฿110.00")).toBeInTheDocument();
  });

  test("confirms the group the system chose", async () => {
    show();
    await userEvent.click(button("ยืนยันกลุ่มนี้"));
    expect(sent(confirm)).toEqual({ itemId: "57", from: "PT000031", productTypeCode: "PT000031" });
    expect(await screen.findByText("สินค้า 57: ยืนยันกลุ่มแล้ว ขึ้นเว็บแล้ว")).toBeInTheDocument();
  });

  test("moves the item to a similar group", async () => {
    show();
    await userEvent.click(option(/^Cushion NO\.03 30g/));
    await userEvent.click(button("ย้ายกลุ่มและยืนยัน"));
    expect(sent(confirm)).toMatchObject({ from: "PT000031", productTypeCode: "PT000033" });
  });

  test("moves the item to a group whose code is typed, which picks that choice", async () => {
    show();
    await userEvent.click(option(/^กลุ่มอื่น/));
    expect(button("ยืนยันกลุ่มนี้")).toBeDisabled();
    await userEvent.click(option(/^Cushion NO\.01 15g/));
    await userEvent.type(screen.getByRole("textbox", { name: "รหัสกลุ่มอื่น" }), " pt000040 ");
    expect(option(/^กลุ่มอื่น/)).toBeChecked();
    await userEvent.click(button("ย้ายกลุ่มและยืนยัน"));
    expect(sent(confirm).productTypeCode).toBe("PT000040");
  });

  test("the code of the group the system chose, typed, is no move", async () => {
    show();
    await userEvent.type(screen.getByRole("textbox", { name: "รหัสกลุ่มอื่น" }), "pt000031");
    expect(button("ยืนยันกลุ่มนี้")).toBeEnabled();
  });

  test("shows five similar groups at first and the others on demand", async () => {
    show({ similarGroups: many(12) });
    expect(screen.getAllByRole("radio")).toHaveLength(1 + 5 + 1);
    expect(screen.queryByText("Cushion NO.15")).toBeNull();
    await userEvent.click(button("ดูอีก 7 กลุ่ม"));
    expect(screen.getAllByRole("radio")).toHaveLength(1 + 12 + 1);
    expect(screen.queryByRole("button", { name: /^ดูอีก/ })).toBeNull();
  });

  test("hides nothing when there are five", () => {
    show({ similarGroups: many(5) });
    expect(screen.getAllByRole("radio")).toHaveLength(1 + 5 + 1);
    expect(screen.queryByRole("button", { name: /^ดูอีก/ })).toBeNull();
  });

  test("says when the site shows nothing of the group, and where it shows a merged one", () => {
    show({
      group: { ...itemReview().group, visibleCount: 0, minPrice: null, maxPrice: null },
      similarGroups: [similarGroup({ mergedIntoCode: "PT000009" })],
    });
    expect(screen.getByText("ยังไม่มีสินค้าบนเว็บ")).toBeInTheDocument();
    expect(screen.getByText("แสดงในกลุ่ม PT000009")).toBeInTheDocument();
  });

  test("says beforehand that an item without a price goes on waiting for one", () => {
    show({ item: { ...itemReview().item, price: null } });
    expect(button("ยืนยันกลุ่มนี้ (รอราคา)")).toBeEnabled();
  });

  test.each([
    ["the confirmation", confirm, () => button("ยืนยันกลุ่มนี้")],
    ["the sale switch", sale, () => screen.getByRole("switch", { name: "เปิดขาย" })],
  ] as const)("while %s runs nothing else can be decided on this item; a refusal gives it back", async (_, action, control) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    show();
    await userEvent.click(control());
    for (const each of [...screen.getAllByRole("radio"), screen.getByRole("textbox"), screen.getByRole("switch"), screen.getByRole("button")]) {
      expect(each).toBeDisabled();
    }
    answer.resolve({ ok: false, message: "สถานะไม่ใช่ REVIEW" });
    expect(await screen.findByText("สินค้า 57: สถานะไม่ใช่ REVIEW")).toBeInTheDocument();
    await waitFor(() => expect(control()).toBeEnabled());
    expect(action).toHaveBeenCalledTimes(1);
  });
});
