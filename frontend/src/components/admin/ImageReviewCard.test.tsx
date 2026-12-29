import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { confirmImageReviewAction, type ActionState } from "@/app/admin/actions";
import { deferred, imageReview, imageReviewItem, reviewPicture } from "@/test/fixtures";
import type { ImageReview } from "@/types/api";
import { AdminNoticeProvider } from "./AdminNotice";
import { ImageReviewCard } from "./ImageReviewCard";

vi.mock("@/app/admin/actions", () => ({ confirmImageReviewAction: vi.fn() }));

const confirm = vi.mocked(confirmImageReviewAction);
const page = (review: ImageReview) => (
  <AdminNoticeProvider>
    <ImageReviewCard review={review} />
  </AdminNoticeProvider>
);
const show = (fields: Partial<ImageReview> = {}) => render(page(imageReview(fields)));
const button = (name: string) => screen.getByRole("button", { name });
const tick = (itemId: number) => screen.getByRole("checkbox", { name: new RegExp(`Lotus's ${itemId}\\b`) });
const all = () => screen.getByRole("checkbox", { name: "เลือกทั้งหมด" });
const row = (itemId: number) => within(tick(itemId).closest("li")!);
const sent = () => {
  const data = confirm.mock.lastCall![1];
  return {
    pictureItemId: data.get("pictureItemId"),
    version: data.get("version"),
    itemIds: data.getAll("itemIds"),
    recordedImageUrls: data.getAll("recordedImageUrls"),
  };
};
const used = (itemId: number, pictureOf = 1) => imageReviewItem(itemId, { uploadedImageUrl: `/product-images/${pictureOf}?v=1` });

beforeEach(() => {
  confirm.mockReset().mockResolvedValue({ ok: true, message: "ใช้รูปนี้กับ 3 รายการแล้ว" });
});

describe("ImageReviewCard", () => {
  test("shows the picture with the shop it was uploaded for, and the group", () => {
    show();
    const card = within(screen.getByRole("article", { name: "Cushion NO.01 15g" }));
    expect(card.getByAltText("รูปที่จะใช้")).toHaveAttribute("src", "/product-images/1?v=1");
    expect(card.getByText("อัปโหลดไว้ที่ Lotus's 1")).toBeInTheDocument();
    expect(card.getByRole("link", { name: "PT000031" })).toHaveAttribute("href", "/admin/products?typeCode=PT000031");
    expect(card.getByText("กลุ่มตามกฎ: Dr.PONG Cushion")).toBeInTheDocument();
    expect(card.getByText("ยังไม่มีรูป 3 รายการ")).toBeInTheDocument();
    expect(card.getByText("4 รายการ · 4 ร้าน")).toBeInTheDocument();
    expect(card.queryByRole("radio")).toBeNull();
  });

  test("ticks every item without a picture, whatever its shop is called, and confirms them", async () => {
    show({ items: [used(1), imageReviewItem(2), imageReviewItem(3, { shopName: "Lotus's 3 คนละเครือ" }), imageReviewItem(4)] });
    expect(all()).toBeChecked();
    expect([2, 3, 4].map((id) => (tick(id) as HTMLInputElement).checked)).toEqual([true, true, true]);
    expect(screen.getByText("เลือก 3 จาก 3 รายการ")).toBeInTheDocument();

    await userEvent.click(button("ใช้รูปนี้กับ 3 รายการ"));

    expect(sent()).toEqual({ pictureItemId: "1", version: "1", itemIds: ["2", "3", "4"], recordedImageUrls: ["", "", ""] });
    expect(await screen.findByText("Cushion NO.01 15g: ใช้รูปนี้กับ 3 รายการแล้ว")).toBeInTheDocument();
  });

  test("an item taken out is not sent, and the card says that it stays without", async () => {
    show();
    await userEvent.click(tick(3));
    expect(all()).not.toBeChecked();
    expect(all()).toBePartiallyChecked();
    expect(screen.getByText(/2 รายการใช้รูปนี้ · เหลือ 1 รายการยังไม่มีรูป จะขึ้นที่นี่อีก/)).toBeInTheDocument();
    await userEvent.click(button("ใช้รูปนี้กับ 2 รายการ"));
    expect(sent().itemIds).toEqual(["2", "4"]);
  });

  test("an item taken out stays out once the others have the picture", async () => {
    const { rerender } = show();
    await userEvent.click(tick(3));
    await userEvent.click(button("ใช้รูปนี้กับ 2 รายการ"));
    rerender(page(imageReview({ items: [used(1), used(2), imageReviewItem(3), used(4), imageReviewItem(5)] })));

    expect(tick(3)).not.toBeChecked();
    expect(tick(5)).toBeChecked();
    expect(tick(2)).toBeChecked();
    expect(tick(2)).toBeDisabled();
    expect(row(2).getByText("ใช้รูปนี้อยู่")).toBeInTheDocument();
  });

  test("nothing can be confirmed with nothing ticked", async () => {
    show();
    await userEvent.click(all());
    expect(all()).not.toBePartiallyChecked();
    expect(button("ใช้รูปนี้")).toBeDisabled();
    expect(screen.getByText(/ยังไม่ได้เลือกรายการ · เหลือ 3 รายการ/)).toBeInTheDocument();
    await userEvent.click(all());
    expect(button("ใช้รูปนี้กับ 3 รายการ")).toBeEnabled();
  });

  test("an item with another picture is offered but not ticked", async () => {
    show({ pictures: [reviewPicture(1)], items: [used(1), used(2, 9), imageReviewItem(3), imageReviewItem(4)] });
    expect(tick(2)).not.toBeChecked();
    expect(row(2).getByText("มีรูปอื่นแล้ว")).toBeInTheDocument();
    expect(row(2).getByRole("presentation")).toHaveAttribute("src", "/product-images/9?v=1");
    await userEvent.click(all());
    const outcome = screen.getByText("หลังยืนยัน").parentElement;
    expect(outcome).toHaveTextContent(/^หลังยืนยัน 3 รายการใช้รูปนี้ · ในนี้แทนรูปเดิม 1 รายการ$/);
    await userEvent.click(tick(4));
    expect(outcome).toHaveTextContent(/^หลังยืนยัน 2 รายการใช้รูปนี้ · ในนี้แทนรูปเดิม 1 รายการ · เหลือ 1 รายการยังไม่มีรูป จะขึ้นที่นี่อีก$/);
    await userEvent.click(button("ใช้รูปนี้กับ 2 รายการ"));
    expect(sent()).toMatchObject({ itemIds: ["3", "2"], recordedImageUrls: ["", "/product-images/9?v=1"] });
  });

  test("sends the picture an item is recorded with also when its file is gone", async () => {
    show({ items: [used(1), imageReviewItem(2, { recordedImageUrl: "/product-images/9?v=1" })] });
    await userEvent.click(button("ใช้รูปนี้กับ 1 รายการ"));
    expect(sent()).toMatchObject({ itemIds: ["2"], recordedImageUrls: ["/product-images/9?v=1"] });
  });

  test("warns how many items lose their picture when the item it was uploaded for takes another", async () => {
    show({
      pictures: [reviewPicture(1), reviewPicture(2, { sharedCount: 1077 })],
      items: [used(1), used(2, 2), used(3, 2), used(4, 2), imageReviewItem(5)],
    });
    const warning = /จะไม่มีรูปจนกว่าจะ REVIEW ใหม่/;
    expect(screen.queryByText(warning)).toBeNull();

    await userEvent.click(tick(2));
    expect(screen.getByText("อีก 1,077 รายการที่ใช้รูปเดิมนั้นจะไม่มีรูปจนกว่าจะ REVIEW ใหม่")).toBeInTheDocument();

    await userEvent.click(tick(3));
    expect(screen.getByText("อีก 1,076 รายการที่ใช้รูปเดิมนั้นจะไม่มีรูปจนกว่าจะ REVIEW ใหม่")).toBeInTheDocument();

    await userEvent.click(tick(2));
    expect(screen.queryByText(warning)).toBeNull();
  });

  test("an item with a feed picture cannot be chosen", () => {
    show({ items: [used(1), imageReviewItem(2, { feedImageUrl: "https://cf/2" }), imageReviewItem(3)] });
    expect(tick(2)).toBeDisabled();
    expect(tick(2)).not.toBeChecked();
    expect(row(2).getByText("ใช้รูปจาก feed")).toBeInTheDocument();
    expect(row(2).getByRole("presentation")).toHaveAttribute("src", "https://cf/2");
    expect(screen.getByText("เลือก 1 จาก 1 รายการ")).toBeInTheDocument();
  });

  test("a ticked item that got a feed picture meanwhile is no longer ticked", async () => {
    const { rerender } = show();
    await userEvent.click(all());
    await userEvent.click(all());
    rerender(page(imageReview({ items: [used(1), imageReviewItem(2, { feedImageUrl: "https://cf/2" }), imageReviewItem(3)] })));
    expect(tick(2)).not.toBeChecked();
    expect(tick(3)).toBeChecked();
    expect(button("ใช้รูปนี้กับ 1 รายการ")).toBeEnabled();
  });

  test("a ticked item that got a picture of its own meanwhile is no longer ticked", async () => {
    const { rerender } = show();
    await userEvent.click(all());
    await userEvent.click(all());
    await userEvent.click(tick(4));
    rerender(page(imageReview({ pictures: [reviewPicture(1), reviewPicture(2)], items: [used(1), used(2, 2), imageReviewItem(3), imageReviewItem(4)] })));
    expect(tick(2)).not.toBeChecked();
    expect(tick(3)).toBeChecked();
    expect(tick(4)).not.toBeChecked();
    await userEvent.click(button("ใช้รูปนี้กับ 1 รายการ"));
    expect(sent().itemIds).toEqual(["3"]);
  });

  test("an item ticked to replace its picture is no longer ticked once it has yet another one", async () => {
    const { rerender } = show({ items: [used(1), used(2, 8)] });
    await userEvent.click(tick(2));
    expect(tick(2)).toBeChecked();
    rerender(page(imageReview({ items: [used(1), used(2, 9)] })));
    expect(tick(2)).not.toBeChecked();
  });

  test("with more pictures one is chosen, and the items it was uploaded for change with it", async () => {
    show({ pictures: [reviewPicture(1), reviewPicture(2, { version: 4 })], items: [used(1), used(2, 2), imageReviewItem(3)] });
    expect(screen.getByRole("group", { name: "กลุ่มนี้มี 2 รูป เลือกรูปเดียว" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "รูปของ Lotus's 1" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: /Lotus's 1\b/ })).toBeNull();
    await userEvent.click(tick(3));

    await userEvent.click(screen.getByRole("radio", { name: "รูปของ Lotus's 2" }));

    expect(screen.getByAltText("รูปที่จะใช้")).toHaveAttribute("src", "/product-images/2?v=1");
    expect(screen.queryByRole("checkbox", { name: /Lotus's 2\b/ })).toBeNull();
    expect(tick(1)).not.toBeChecked();
    expect(tick(3)).toBeChecked();
    await userEvent.click(button("ใช้รูปนี้กับ 1 รายการ"));
    expect(sent()).toEqual({ pictureItemId: "2", version: "4", itemIds: ["3"], recordedImageUrls: [""] });
  });

  test("falls back to a picture that is still there when the chosen one is gone", async () => {
    const pictures = [reviewPicture(1), reviewPicture(2)];
    const { rerender } = show({ pictures });
    await userEvent.click(screen.getByRole("radio", { name: "รูปของ Lotus's 2" }));
    rerender(page(imageReview({ pictures: [pictures[0]] })));
    expect(screen.getByAltText("รูปที่จะใช้")).toHaveAttribute("src", "/product-images/1?v=1");
  });

  test("lists the items without a picture first, and names them only when their names differ", () => {
    show({ items: [used(1), imageReviewItem(6, { feedImageUrl: "https://cf/6" }), used(2), imageReviewItem(3), used(4, 9), imageReviewItem(5)] });
    expect(screen.getAllByRole("listitem").map((li) => /Lotus's (\d)/.exec(li.textContent)![1])).toEqual(["3", "5", "4", "2", "6"]);
    expect(screen.queryByText("Dr.PONG Cushion NO.01 15g")).toBeNull();
  });

  test("names every item when their names differ, with its price and link", () => {
    show({ ruleTypeName: null, items: [used(1), imageReviewItem(2, { displayName: "Cushion เบอร์ 1", price: null, shopName: "Lotus's 1" })] });
    const item = within(screen.getByRole("listitem"));
    expect(item.getByText("Cushion เบอร์ 1")).toBeInTheDocument();
    expect(item.getByText("ไม่ทราบราคา")).toBeInTheDocument();
    expect(item.getByRole("link", { name: "เปิดลิงก์ Shopee ของ Lotus's 1" })).toHaveAttribute("href", "https://s.shopee.co.th/a2");
    expect(screen.getByText("2 รายการ · 1 ร้าน")).toBeInTheDocument();
    expect(screen.getByText("กลุ่มตามกฎ: ไม่มี")).toBeInTheDocument();
  });

  test("a group where every item has a picture says so", () => {
    show({ items: [used(1), used(2)] });
    expect(screen.getByText("มีรูปครบแล้ว")).toBeInTheDocument();
    expect(all()).toBeDisabled();
    expect(all()).not.toBeChecked();
    expect(button("ใช้รูปนี้")).toBeDisabled();
  });

  test("everything is locked while the confirmation runs", async () => {
    const running = deferred<ActionState>();
    confirm.mockReturnValue(running.promise);
    show({ pictures: [reviewPicture(1), reviewPicture(9)] });
    await userEvent.click(button("ใช้รูปนี้กับ 3 รายการ"));

    expect(button("กำลังบันทึก…")).toBeDisabled();
    expect(all()).toBeDisabled();
    expect(tick(2)).toBeDisabled();
    expect(screen.getByRole("radio", { name: "รูปของ Lotus's 9" })).toBeDisabled();

    running.resolve({ ok: false, message: "รูปหรือกลุ่มของสินค้าเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วตรวจใหม่" });
    await waitFor(() => expect(button("ใช้รูปนี้กับ 3 รายการ")).toBeEnabled());
    expect(screen.getByRole("status")).toHaveTextContent("รีเฟรชหน้าแล้วตรวจใหม่");
  });
});
