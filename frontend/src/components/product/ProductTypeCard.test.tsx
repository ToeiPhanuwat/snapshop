import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { ProductTypeSummary } from "@/types/api";
import { ProductTypeCard } from "./ProductTypeCard";

const type: ProductTypeSummary = {
  code: "PT000003",
  name: "Sunscreen 30ml",
  offerCount: 4,
  minPrice: 299,
  maxPrice: 399,
  image: { url: "https://cf.shopee.co.th/file/a.jpg", shopName: "drpong official" },
  link: "https://s.shopee.co.th/abc",
};

const link = (name: string | RegExp) => screen.getByRole("link", { name });
const pictureLink = () => link("ไปที่ร้านค้า: Sunscreen 30ml");

function expectShopLink(element: HTMLElement) {
  expect(element).toHaveAttribute("href", "https://s.shopee.co.th/abc");
  expect(element).toHaveAttribute("target", "_blank");
  expect(element).toHaveAttribute("rel", "noopener noreferrer sponsored");
}

describe("ProductTypeCard", () => {
  test("shows the name, category, starting price and the shop its picture comes from", () => {
    const { container } = render(<ProductTypeCard type={type} category="สกินแคร์และความงาม" />);
    expect(screen.getByRole("heading", { name: "Sunscreen 30ml" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sunscreen 30ml" })).toHaveAttribute("src", "https://cf.shopee.co.th/file/a.jpg");
    expect(container).toHaveTextContent("สกินแคร์และความงาม");
    expect(container).toHaveTextContent("drpong official");
    expect(container).toHaveTextContent("ราคาเริ่มต้น฿299");
    expect(container).not.toHaveTextContent("399");
  });

  test("shades only the bottom 30% of the picture, softer in the light theme", () => {
    render(<ProductTypeCard type={type} category="c" />);
    const shade = screen.getByTestId("picture-shade");
    expect(shade).toHaveClass("via-transparent", "via-30%", "from-slate-900");
    expect(shade).toHaveClass("light:from-white/80");
    expect(shade).not.toHaveClass("light:from-white");
  });

  test("goes to the shop when the picture is clicked", () => {
    render(<ProductTypeCard type={type} category="c" />);
    expectShopLink(pictureLink());
  });

  test("with several offers, both the badge and the button open the comparison", () => {
    const { container } = render(<ProductTypeCard type={type} category="c" />);
    expect(link("4 ข้อเสนอ")).toHaveAttribute("href", "/types/PT000003");
    expect(link("เช็ค 4 ข้อเสนอ")).toHaveAttribute("href", "/types/PT000003");
    expect(container).toHaveTextContent("พร้อมเปรียบเทียบ");
    expect(screen.queryByRole("link", { name: "ไปที่ร้าน" })).not.toBeInTheDocument();
  });

  test("two offers are already enough to compare", () => {
    render(<ProductTypeCard type={{ ...type, offerCount: 2 }} category="c" />);
    expect(link("เช็ค 2 ข้อเสนอ")).toHaveAttribute("href", "/types/PT000003");
  });

  test("with one offer there is nothing to compare: the badge and the button go to the shop", () => {
    const { container } = render(<ProductTypeCard type={{ ...type, offerCount: 1 }} category="c" />);
    expectShopLink(link("1 ข้อเสนอ"));
    expectShopLink(link("ไปที่ร้าน"));
    expect(container).not.toHaveTextContent("พร้อมเปรียบเทียบ");
    expect(container).not.toHaveTextContent("เช็ค");
  });

  test("without a picture it names no shop but can still be clicked", () => {
    const { container } = render(<ProductTypeCard type={{ ...type, image: null }} category="c" />);
    expect(screen.getByText("ยังไม่มีรูป")).toBeInTheDocument();
    expect(container).not.toHaveTextContent("drpong official");
    expectShopLink(pictureLink());
  });
});
