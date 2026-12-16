import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { offer } from "@/test/fixtures";
import type { ProductTypeDetail } from "@/types/api";
import { GroupSummary } from "./GroupSummary";

const type: ProductTypeDetail = {
  code: "PT000031",
  name: "activeIN 15 ml",
  offerCount: 2,
  minPrice: 306,
  maxPrice: 312,
  image: { url: "https://cf.shopee.co.th/file/a.jpg", shopName: "thailand shop" },
  link: "https://s.shopee.co.th/a",
  offers: [offer({ price: 306, listPrice: 736 }), offer({ itemId: 2, price: 312 })],
};

describe("GroupSummary", () => {
  test("names the group and sums up its offers", () => {
    const { container } = render(<GroupSummary type={type} />);
    expect(screen.getByRole("heading", { level: 1, name: "activeIN 15 ml" })).toBeInTheDocument();
    expect(container).toHaveTextContent("พบ 2 ข้อเสนอ");
    expect(container).toHaveTextContent("เรียงราคา: น้อยไปมาก");
    expect(container).toHaveTextContent("ช่วงราคา฿306 – ฿312");
    expect(container).toHaveTextContent("ลดจากราคาเต็มของร้านสูงสุด -58%");
  });

  test("shows the picture with its shop's name, linking to that shop", () => {
    const { container } = render(<GroupSummary type={type} />);
    const picture = screen.getByRole("link", { name: "ไปที่ร้าน thailand shop" });
    expect(picture).toHaveAttribute("href", "https://s.shopee.co.th/a");
    expect(picture).toHaveAttribute("rel", "noopener noreferrer sponsored");
    expect(picture).toContainElement(screen.getByRole("img", { name: "activeIN 15 ml" }));
    expect(container).toHaveTextContent("thailand shop");
  });

  test("leaves out the discount when no shop gives a full price, and the sorting note for one offer", () => {
    const { container } = render(<GroupSummary type={{ ...type, offerCount: 1, maxPrice: 306, offers: [offer({ price: 306 })] }} />);
    expect(container).not.toHaveTextContent("ลดจากราคาเต็ม");
    expect(container).not.toHaveTextContent("เรียงราคา");
    expect(container).toHaveTextContent("พบ 1 ข้อเสนอ");
  });
});
