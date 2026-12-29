import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { moveAction, resolveAction, saleAction, type ActionState } from "@/app/admin/actions";
import { adminProduct, adminProductDetail, deferred } from "@/test/fixtures";
import type { AdminProductDetail } from "@/types/api";
import { AdminNoticeProvider } from "./AdminNotice";
import { ProductDetail } from "./ProductDetail";

vi.mock("@/app/admin/actions", () => ({ resolveAction: vi.fn(), moveAction: vi.fn(), saleAction: vi.fn() }));

const resolve = vi.mocked(resolveAction);
const move = vi.mocked(moveAction);
const sale = vi.mocked(saleAction);

const show = (fields: Partial<AdminProductDetail> = {}) =>
  render(<ProductDetail detail={adminProductDetail(fields)} />, { wrapper: AdminNoticeProvider });
const card = (name: string) => screen.getByRole("region", { name });
/** What a card says about one thing. */
const fact = (cardName: string, label: string) => {
  const term = within(card(cardName)).getByText(label);
  return term.nextElementSibling as HTMLElement;
};
const button = (name: string) => screen.getByRole("button", { name });
const saleSwitch = () => screen.getByRole("switch", { name: "เปิดขาย" });

beforeEach(() => {
  resolve.mockReset();
  move.mockReset();
  sale.mockReset();
});

describe("the item itself", () => {
  test("shows its whole name, id, picture, status and link", () => {
    show({ product: adminProduct({ itemId: 40381629969, displayName: "Dr.PONG Sunscreen", imageUrl: "/product-images/1?v=1", link: "https://s.shopee.co.th/a1" }) });
    expect(screen.getByRole("heading", { level: 1, name: "Dr.PONG Sunscreen" })).toBeInTheDocument();
    expect(screen.getByText("40381629969")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Dr.PONG Sunscreen" })).toHaveAttribute("src", "/product-images/1?v=1");
    expect(screen.getByText("ปกติ")).toBeInTheDocument();
    expect(screen.getByText("แสดงบนเว็บ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เปิดลิงก์ Shopee" })).toHaveAttribute("href", "https://s.shopee.co.th/a1");
  });

  test("says that shoppers do not see it, and why", () => {
    show({ product: adminProduct({ status: "NOT_IN_LATEST", onUserSite: false }) });
    expect(screen.getByText("ไม่ขึ้นเว็บ")).toBeInTheDocument();
    expect(screen.getByText("ไม่อยู่ในรอบล่าสุด")).toBeInTheDocument();
    expect(screen.queryByText("แสดงบนเว็บ")).not.toBeInTheDocument();
  });

  test("keeps its own name while the page of the item seen before is still in the document, hidden", () => {
    const page = (displayName: string) => <ProductDetail detail={adminProductDetail({ product: adminProduct({ displayName }) })} />;
    render(
      <>
        <div style={{ display: "none" }}>{page("สินค้าก่อนหน้า")}</div>
        {page("สินค้าที่เปิดอยู่")}
      </>,
      { wrapper: AdminNoticeProvider },
    );
    expect(card("สินค้าที่เปิดอยู่")).toContainElement(saleSwitch());
  });
});

describe("the decisions", () => {
  test.each([
    ["ตรวจแล้ว", resolve, () => button("ตรวจแล้ว")],
    ["ย้าย", move, () => button("ย้าย")],
    ["the switch", sale, saleSwitch],
  ] as const)("while %s runs, no other decision can be made", async (_, action, control) => {
    const answer = deferred<ActionState>();
    action.mockReturnValue(answer.promise);
    show({ product: adminProduct({ itemId: 1001, status: "REVIEW", onUserSite: false }) });
    await userEvent.click(button("ย้ายกลุ่ม"));
    const decisions = () => [button("ตรวจแล้ว"), button("ย้าย"), saleSwitch()];

    await userEvent.click(control());
    expect(action.mock.calls[0][1].get("itemId")).toBe("1001");
    for (const decision of decisions()) expect(decision).toBeDisabled();

    answer.resolve({ ok: true, message: "เสร็จแล้ว" });
    expect(await screen.findByText(/เสร็จแล้ว$/)).toBeInTheDocument();
    await waitFor(() => decisions().forEach((decision) => expect(decision).toBeEnabled()));
  });

  test("an item off sale can only be put back", () => {
    show({ product: adminProduct({ status: "DISCONTINUED", onUserSite: false }) });
    expect(button("ย้ายกลุ่ม")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "ตรวจแล้ว" })).not.toBeInTheDocument();
    expect(saleSwitch()).not.toBeChecked();
    expect(saleSwitch()).toBeEnabled();
  });
});

describe("price and sales", () => {
  test("shows the price, what was sold and the commission, with the latest file, which they are from", () => {
    show();
    expect(fact("ราคาและยอดขาย", "ราคา")).toHaveTextContent("฿399.00");
    expect(fact("ราคาและยอดขาย", "ยอดขาย")).toHaveTextContent("10พัน+");
    expect(fact("ราคาและยอดขาย", "อัตราค่าคอมมิชชัน")).toHaveTextContent("7.5%");
    expect(fact("ราคาและยอดขาย", "ค่าคอมมิชชัน")).toHaveTextContent("฿29.93");
    expect(card("ราคาและยอดขาย")).toHaveTextContent(/ยอดขายและค่าคอมมิชชันตามไฟล์วันที่ 19 ธ\.ค\. 2569/);
  });

  test("says what is not known", () => {
    show({
      product: adminProduct({ price: null }),
      sales: { soldText: null, commissionRate: null, commissionAmount: null },
    });
    expect(fact("ราคาและยอดขาย", "ราคา")).toHaveTextContent("ไม่ทราบราคา");
    for (const label of ["ยอดขาย", "อัตราค่าคอมมิชชัน", "ค่าคอมมิชชัน"]) {
      expect(fact("ราคาและยอดขาย", label)).toHaveTextContent("ไม่มีข้อมูล");
    }
  });
});

test("shows the shop with both links; without an affiliate link it says so", () => {
  const { unmount } = show({ product: adminProduct({ shopName: "beauty shop", shopType: "PREFERRED" }) });
  expect(fact("ร้านค้า", "ชื่อร้าน")).toHaveTextContent("beauty shop");
  expect(fact("ร้านค้า", "ประเภท")).toHaveTextContent("ร้านแนะนำ");
  expect(fact("ร้านค้า", "รหัสร้าน")).toHaveTextContent("77");
  const link = (label: string) => within(fact("ร้านค้า", label)).getByRole("link");
  expect(link("ลิงก์ affiliate")).toHaveAttribute("href", "https://s.shopee.co.th/a1");
  expect(link("ลิงก์สินค้า")).toHaveAttribute("href", "https://shopee.co.th/product/77/1001");
  expect(link("ลิงก์สินค้า")).toHaveTextContent("shopee.co.th/product/77/1001");
  unmount();

  show({ shop: { shopId: 77, productUrl: "https://shopee.co.th/product/77/1001", affiliateUrl: null } });
  expect(fact("ร้านค้า", "ลิงก์ affiliate")).toHaveTextContent("ไม่มีข้อมูล");
});

describe("the groups", () => {
  test("names both groups and the one the site shows, each leading to its items", () => {
    show({
      groups: {
        keywordName: "Dr. PONG",
        nameGroup: { code: "PT000001", name: "Sunscreen 30ml" },
        ruleGroup: { code: "PT000009", name: "Sunscreen" },
        shownUnder: { code: "PT000009", name: "Sunscreen" },
      },
    });
    expect(fact("กลุ่ม", "คำค้น")).toHaveTextContent("Dr. PONG");
    expect(fact("กลุ่ม", "กลุ่มตามชื่อ")).toHaveTextContent("PT000001 Sunscreen 30ml");
    expect(within(fact("กลุ่ม", "กลุ่มตามชื่อ")).getByRole("link")).toHaveAttribute("href", "/admin/products?typeCode=PT000001");
    expect(fact("กลุ่ม", "กลุ่มตามกฎ")).toHaveTextContent("PT000009 Sunscreen");
    expect(fact("กลุ่ม", "แสดงบนเว็บในกลุ่ม")).toHaveTextContent("PT000009 Sunscreen");
  });

  test("an item off the site has no group there yet, and one in no rule group says so", () => {
    show({ product: adminProduct({ status: "REVIEW", onUserSite: false }) });
    expect(fact("กลุ่ม", "กลุ่มตามกฎ")).toHaveTextContent("ไม่มี");
    expect(within(card("กลุ่ม")).queryByText("แสดงบนเว็บในกลุ่ม")).not.toBeInTheDocument();
    expect(fact("กลุ่ม", "กลุ่มที่จะใช้เมื่อขึ้นเว็บ")).toHaveTextContent("PT000001");
  });
});

describe("what the feed gave", () => {
  const feed = (fields: Partial<AdminProductDetail["feed"]>) => show({ feed: { ...adminProductDetail().feed, ...fields } });

  test("shows its numbers once there are any", () => {
    feed({ syncedAt: "2026-12-20T03:00:00Z", listPrice: 500, stock: 86852, itemRating: 4.94, shopRating: null });
    expect(fact("ข้อมูลจาก feed", "ราคาเต็ม")).toHaveTextContent("฿500.00");
    expect(fact("ข้อมูลจาก feed", "stock")).toHaveTextContent("86,852");
    expect(fact("ข้อมูลจาก feed", "คะแนนสินค้า")).toHaveTextContent("4.94");
    expect(fact("ข้อมูลจาก feed", "คะแนนร้าน")).toHaveTextContent("ไม่มีข้อมูล");
    expect(fact("ข้อมูลจาก feed", "ได้ข้อมูลเมื่อ")).toHaveTextContent("20 ธ.ค. 2569");
    expect(card("ข้อมูลจาก feed")).not.toHaveTextContent("รอ");
  });

  test.each([
    ["EXTRAS", "รอรูป ประเภทร้าน stock และคะแนน"],
    ["PRICE", "รอราคา รูป ประเภทร้าน stock และคะแนน"],
  ] as const)("without any it says so in one line, and what the item waits for (%s)", (need, waits) => {
    feed({ need });
    expect(card("ข้อมูลจาก feed")).toHaveTextContent("ยังไม่มีข้อมูลจาก feed");
    expect(card("ข้อมูลจาก feed")).toHaveTextContent(waits);
    expect(card("ข้อมูลจาก feed")).not.toHaveTextContent("ไม่มีข้อมูลที่รอ");
    expect(within(card("ข้อมูลจาก feed")).queryByText("stock")).not.toBeInTheDocument();
  });

  test("says which file was already searched in vain", () => {
    feed({ need: "EXTRAS", missedInFileOf: "2026-12-21T03:00:00Z" });
    expect(card("ข้อมูลจาก feed")).toHaveTextContent(/ไฟล์ feed ที่โหลดเมื่อ 21 ธ\.ค\. 2569 .* ไม่มีข้อมูลที่รอ/);
  });
});

test("lists the imports with the latest on top", () => {
  show();
  const labels = within(card("การนำเข้า")).getAllByRole("term").map((term) => term.textContent);
  expect(labels).toEqual(["พบล่าสุด", "พบครั้งแรก"]);
  expect(fact("การนำเข้า", "พบล่าสุด")).toHaveTextContent(/19 ธ\.ค\. 2569 .*day2\.csv/);
  expect(fact("การนำเข้า", "พบครั้งแรก")).toHaveTextContent(/8 ธ\.ค\. 2569 .*day1\.csv/);
});

describe("the price history", () => {
  const rows = () => within(card("ประวัติราคา")).getAllByRole("listitem").map((row) => row.textContent);

  test("starts with the price of today and goes back in time", () => {
    show({
      priceHistory: [
        { price: 475, validFrom: "2026-12-10T05:00:00Z", validTo: "2026-12-19T14:55:00Z" },
        { price: null, validFrom: "2026-12-08T12:49:00Z", validTo: "2026-12-10T05:00:00Z" },
      ],
    });
    expect(rows()).toHaveLength(3);
    expect(rows()[0]).toMatch(/^19 ธ\.ค\. 2569 .* ถึงปัจจุบัน.*฿399\.00$/);
    expect(rows()[1]).toMatch(/^10 ธ\.ค\. 2569 .* ถึง 19 ธ\.ค\. 2569 .*฿475\.00$/);
    expect(rows()[2]).toMatch(/^8 ธ\.ค\. 2569 .*ไม่ทราบราคา$/);
  });

  test("the last price of an item off sale has an end", () => {
    show({ product: adminProduct({ status: "DISCONTINUED", onUserSite: false }), priceUntil: "2026-12-25T03:00:00Z" });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatch(/ถึง 25 ธ\.ค\. 2569/);
    expect(rows()[0]).not.toContain("ปัจจุบัน");
  });
});
