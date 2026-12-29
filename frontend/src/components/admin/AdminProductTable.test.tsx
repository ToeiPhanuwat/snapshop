import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { moveAction, resolveAction, saleAction, type ActionState } from "@/app/admin/actions";
import { adminProduct, deferred } from "@/test/fixtures";
import type { AdminProduct } from "@/types/api";
import { AdminNoticeProvider } from "./AdminNotice";
import { AdminProductTable } from "./AdminProductTable";

vi.mock("@/app/admin/actions", () => ({ resolveAction: vi.fn(), moveAction: vi.fn(), saleAction: vi.fn() }));

const resolve = vi.mocked(resolveAction);
const move = vi.mocked(moveAction);
const sale = vi.mocked(saleAction);

const show = (...products: Partial<AdminProduct>[]) =>
  render(<AdminProductTable products={products.map((p, i) => adminProduct({ productId: i + 1, ...p }))} />, { wrapper: AdminNoticeProvider });
/** The rows of one product: its own and, below it, the one for moving it and for messages. */
const items = () => screen.getAllByRole("rowgroup").slice(1);
const button = (name: string) => screen.getByRole("button", { name });
const saleSwitch = () => screen.getByRole("switch", { name: "เปิดขาย" });

beforeEach(() => {
  resolve.mockReset();
  move.mockReset();
  sale.mockReset();
});

describe("AdminProductTable", () => {
  test("says there is nothing to show", () => {
    const { rerender } = render(<AdminProductTable products={[]} />);
    expect(screen.getByText("ไม่มีรายการ")).toBeInTheDocument();
    rerender(<AdminProductTable products={[]} empty="ไม่พบสินค้า" />);
    expect(screen.getByText("ไม่พบสินค้า")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("shows what the admin needs to decide on each item", () => {
    show({
      itemId: 40381629969,
      displayName: "Dr.PONG Sunscreen",
      status: "REVIEW",
      shopType: "PREFERRED",
      shopName: "beauty shop",
      price: null,
      productTypeCode: "PT000007",
      typeName: "Sunscreen 30ml",
      lastSeenAt: "2026-11-17T03:00:00Z",
      link: "https://shopee.co.th/product/1/1001",
    });
    const item = within(items()[0]);
    for (const text of ["Dr.PONG Sunscreen", "40381629969", "รอตรวจ", "ร้านแนะนำ", "beauty shop", "ไม่ทราบราคา", /17 พ.ย. 2569/]) {
      expect(item.getByText(text)).toBeInTheDocument();
    }
    const group = item.getByRole("link", { name: "PT000007" });
    expect(group).toHaveAttribute("href", "/admin/products?typeCode=PT000007");
    expect(group).toHaveAttribute("title", "Sunscreen 30ml");
    const shop = item.getByRole("link", { name: "เปิดลิงก์ Shopee" });
    expect(shop).toHaveAttribute("href", "https://shopee.co.th/product/1/1001");
    expect(shop).toHaveAttribute("target", "_blank");
  });

  test("shows each item's picture, or says it has none", () => {
    show({ displayName: "Dr.PONG Serum", imageUrl: "/product-images/1001?v=1" }, { displayName: "Dr.PONG Cream", imageUrl: null });
    const [withPicture, without] = items();
    expect(within(withPicture).getByRole("img", { name: "Dr.PONG Serum" })).toHaveAttribute("src", "/product-images/1001?v=1");
    expect(within(without).queryByRole("img")).not.toBeInTheDocument();
    expect(within(without).getByText("ยังไม่มีรูป")).toBeInTheDocument();
  });

  test("the item's id leads to its own page; its name is only text", () => {
    show({ itemId: 40381629969, displayName: "Dr.PONG Sunscreen" });
    expect(screen.getByRole("link", { name: "40381629969" })).toHaveAttribute("href", "/admin/products/40381629969");
    expect(screen.queryByRole("link", { name: /Dr\.PONG Sunscreen/ })).not.toBeInTheDocument();
  });

  test.each([
    ["NOT_IN_LATEST", "ไม่อยู่ในรอบล่าสุด"],
    ["REVIEW", "รอตรวจ"],
    ["PRICE_PENDING", "รอราคาจากฟีด"],
    ["OUT_OF_STOCK", "สินค้าหมด"],
    ["TEST", "สินค้าทดสอบ"],
    ["DISCONTINUED", "เลิกขาย"],
  ] as const)("an item that shoppers do not see says so apart from the reason (%s)", (status, reason) => {
    show({ status, onUserSite: false });
    expect(screen.getByText("ไม่ขึ้นเว็บ")).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
  });

  test("an item on the site shows only its status", () => {
    show({ status: "OK", onUserSite: true });
    expect(screen.getByText("ปกติ")).toBeInTheDocument();
    expect(screen.queryByText("ไม่ขึ้นเว็บ")).not.toBeInTheDocument();
  });

  test("offers the review button only for an item waiting for review", () => {
    show({ status: "REVIEW" }, { status: "OK" });
    const [waiting, ok] = items();
    expect(within(waiting).getByRole("button", { name: "ตรวจแล้ว" })).toBeInTheDocument();
    expect(within(ok).queryByRole("button", { name: "ตรวจแล้ว" })).not.toBeInTheDocument();
  });
});

describe("the sale switch", () => {
  test.each([
    ["OK", true, "false"],
    ["NOT_IN_LATEST", true, "false"],
    ["DISCONTINUED", false, "true"],
  ] as const)("of an item with status %s is on: %s, and pressing it asks for onSale=%s", async (status, on, asked) => {
    sale.mockResolvedValue({ ok: true, message: "บันทึกแล้ว" });
    show({ itemId: 1001, status });
    expect(saleSwitch()).toHaveAttribute("aria-checked", String(on));

    await userEvent.click(saleSwitch());
    expect(Object.fromEntries(sale.mock.calls[0][1])).toEqual({ itemId: "1001", onSale: asked });
    expect(await screen.findByText("สินค้า 1001: บันทึกแล้ว")).toBeInTheDocument();
  });

  test("what came of it outlives the row, until the admin closes it or uses a switch again", async () => {
    const second = deferred<ActionState>();
    sale.mockResolvedValueOnce({ ok: true, warning: true, message: "ยังไม่ขึ้นเว็บ" }).mockReturnValueOnce(second.promise);
    const { rerender } = show({ itemId: 1001, status: "DISCONTINUED" });
    await userEvent.click(saleSwitch());
    expect(await screen.findByText("สินค้า 1001: ยังไม่ขึ้นเว็บ")).toBeInTheDocument();

    // the list was filtered by "เลิกขาย", so the item leaves it
    rerender(<AdminProductTable products={[]} />);
    expect(screen.getByText("สินค้า 1001: ยังไม่ขึ้นเว็บ")).toBeInTheDocument();

    rerender(<AdminProductTable products={[adminProduct({ itemId: 1002 })]} />);
    await userEvent.click(saleSwitch());
    expect(screen.queryByText(/1001:/)).not.toBeInTheDocument();
    second.resolve({ ok: false, message: "ไม่พบสินค้า" });
    expect(await screen.findByText("สินค้า 1002: ไม่พบสินค้า")).toBeInTheDocument();
    await userEvent.click(button("ปิดข้อความ"));
    expect(screen.queryByText(/1002:/)).not.toBeInTheDocument();
  });

  test("an item off sale has to be put back before it can be moved", () => {
    show({ status: "DISCONTINUED" });
    expect(screen.getByText("เลิกขาย")).toBeInTheDocument();
    expect(button("ย้ายกลุ่ม")).toBeDisabled();
  });
});

describe("moving an item", () => {
  test("opens below the item and sends the group code the admin typed", async () => {
    move.mockResolvedValue({ ok: false, message: "ไม่พบกลุ่มสินค้า PT000002" });
    show({ itemId: 1001 });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    await userEvent.click(button("ย้ายกลุ่ม"));
    await userEvent.type(screen.getByRole("textbox", { name: "ย้ายไปกลุ่ม" }), "pt000002");
    await userEvent.click(button("ย้าย"));
    expect(Object.fromEntries(move.mock.calls[0][1])).toEqual({ itemId: "1001", productTypeCode: "pt000002" });
    expect(await screen.findByText("ไม่พบกลุ่มสินค้า PT000002")).toBeInTheDocument();

    await userEvent.click(button("ย้ายกลุ่ม"));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("ไม่พบกลุ่มสินค้า PT000002")).toBeInTheDocument();
  });
});

test("an item has a second row only for what came of a decision", async () => {
  resolve.mockResolvedValue({ ok: false, message: "ไม่พบสินค้า" });
  show({ status: "REVIEW" });
  const rows = () => within(items()[0]).getAllByRole("row");
  expect(rows()).toHaveLength(1);

  await userEvent.click(button("ตรวจแล้ว"));
  expect(await screen.findByText("ไม่พบสินค้า")).toBeInTheDocument();
  expect(rows()).toHaveLength(2);
});

describe("one decision at a time", () => {
  test.each([
    ["ตรวจแล้ว", resolve, () => button("ตรวจแล้ว")],
    ["ย้าย", move, () => button("ย้าย")],
    ["the switch", sale, saleSwitch],
  ] as const)("while %s runs, no other decision on the item can be made", async (_, action, control) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    show({ itemId: 1001, status: "REVIEW" });
    await userEvent.click(button("ย้ายกลุ่ม"));
    const decisions = () => [button("ตรวจแล้ว"), button("ย้าย"), saleSwitch()];

    await userEvent.click(control());
    expect(action.mock.calls[0][1].get("itemId")).toBe("1001");
    for (const decision of decisions()) expect(decision).toBeDisabled();

    answer.resolve({ ok: true, message: "เสร็จแล้ว" });
    expect(await screen.findByText(/เสร็จแล้ว$/)).toBeInTheDocument();
    await waitFor(() => decisions().forEach((decision) => expect(decision).toBeEnabled()));
  });
});

test("copies the item's link", async () => {
  const user = userEvent.setup();
  show({ link: "https://s.shopee.co.th/a1" });
  await user.click(button("คัดลอกลิงก์"));
  expect(await navigator.clipboard.readText()).toBe("https://s.shopee.co.th/a1");
  expect(screen.getByText("คัดลอกลิงก์แล้ว")).toBeInTheDocument();
});
