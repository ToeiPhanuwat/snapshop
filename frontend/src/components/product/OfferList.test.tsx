import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { offer } from "@/test/fixtures";
import { OfferList } from "./OfferList";

const cheap = offer({
  itemId: 1,
  shopName: "cheap shop",
  displayName: "Serum 15ml",
  shopType: "REGULAR",
  price: 306,
  listPrice: 736,
  soldText: "386",
  soldCount: 386,
  stock: 100,
  itemRating: 5,
  shopRating: 4.79,
  link: "https://s.shopee.co.th/a",
  imageUrl: "https://cf.shopee.co.th/file/a.jpg",
});
const popular = offer({ itemId: 2, shopName: "mall shop", shopType: "MALL", price: 399.5, soldText: "100พัน+", soldCount: 100000 });
const plain = offer({ itemId: 3, shopName: "plain shop", shopType: "PREFERRED", price: 450, soldText: "0", soldCount: 0, stock: 0, itemRating: 0 });

const items = () => screen.getAllByRole("listitem");
const mark = (item: HTMLElement) => within(item).getByRole("article").dataset.mark;

describe("OfferList", () => {
  test("keeps the order given and shows what each shop has", () => {
    render(<OfferList offers={[cheap, popular, plain]} />);
    const [first, second, third] = items();
    for (const text of ["cheap shop", "ร้านค้าทั่วไป", "Serum 15ml", "5.0", "4.8", "ขายแล้ว 386 ชิ้น", "คงเหลือ 100 ชิ้น", "฿306", "฿736", "-58%"]) {
      expect(first).toHaveTextContent(text);
    }
    expect(second).toHaveTextContent("MALL");
    expect(second).toHaveTextContent("ขายแล้ว 100พัน+ ชิ้น");
    expect(second).toHaveTextContent("฿399.50");
    expect(third).toHaveTextContent("ร้านแนะนำ");
  });

  test("leaves out what is missing or zero", () => {
    render(<OfferList offers={[cheap, plain]} />);
    const third = items()[1];
    for (const text of ["ขายแล้ว", "คงเหลือ", "0.0", "%"]) {
      expect(third).not.toHaveTextContent(text);
    }
    expect(within(third).queryByTitle("คะแนนสินค้า")).not.toBeInTheDocument();
    expect(within(third).queryByTitle("คะแนนร้านค้า")).not.toBeInTheDocument();
  });

  test("labels the cheapest and the best seller, each in its own colour", () => {
    render(<OfferList offers={[cheap, popular, plain]} />);
    const [first, second, third] = items();
    expect(items().map(mark)).toEqual(["cheapest", "best", "none"]);
    expect(first).toHaveTextContent("ราคาถูกที่สุด");
    expect(first).not.toHaveTextContent("ขายดีที่สุด");
    expect(second).toHaveTextContent("ขายดีที่สุด");
    expect(third).not.toHaveTextContent("ถูกที่สุด");
    expect(within(first).getByText("฿306")).toHaveClass("text-emerald-400");
    expect(within(second).getByText("฿399.50")).toHaveClass("text-amber-400");
    expect(within(third).getByText("฿450")).not.toHaveClass("text-emerald-400", "text-amber-400");
  });

  test("an offer that is both gets both labels and the two-colour frame", () => {
    render(<OfferList offers={[{ ...cheap, soldCount: 200000 }, popular]} />);
    expect(mark(items()[0])).toBe("both");
    expect(items()[0]).toHaveTextContent("ราคาถูกที่สุด");
    expect(items()[0]).toHaveTextContent("ขายดีที่สุด");
  });

  test("keeps a long name readable: three lines on a phone, all of it on hover", () => {
    render(<OfferList offers={[cheap]} />);
    const name = screen.getByRole("heading", { name: "Serum 15ml" });
    expect(name).toHaveAttribute("title", "Serum 15ml");
    expect(name).toHaveClass("line-clamp-3", "sm:line-clamp-2");
  });

  test("shows a single offer without labels", () => {
    render(<OfferList offers={[cheap]} />);
    expect(mark(items()[0])).toBe("none");
    expect(items()[0]).not.toHaveTextContent("ที่สุด");
  });

  test("links the button and the picture to the shop, in a new tab, as sponsored", () => {
    render(<OfferList offers={[cheap]} />);
    for (const name of ["ไปที่ร้านค้า", "ไปที่ร้านค้า: Serum 15ml"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", "https://s.shopee.co.th/a");
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer sponsored");
    }
  });

  test("shows each shop's own picture, and a placeholder where there is none", () => {
    render(<OfferList offers={[cheap, popular]} />);
    const [first, second] = items();
    expect(within(first).getByRole("img", { name: "Serum 15ml" })).toHaveAttribute("src", "https://cf.shopee.co.th/file/a.jpg");
    expect(within(second).queryByRole("img")).not.toBeInTheDocument();
    expect(second).toHaveTextContent("ยังไม่มีรูป");
  });
});
