import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { OfferHeader } from "./OfferHeader";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));

describe("OfferHeader", () => {
  test("names the site and the page, with the way back and the theme button", () => {
    const { container } = render(<OfferHeader code="PT000001" comparable />);
    expect(container).toHaveTextContent("Curated Picks");
    expect(container).toHaveTextContent("เปรียบเทียบข้อเสนอ (เรียงราคาน้อยไปมาก)");
    expect(screen.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" })).toBeInTheDocument();
  });

  test("explains the two colours only when there are offers to compare", () => {
    const { container, rerender } = render(<OfferHeader code="PT000001" comparable />);
    expect(container).toHaveTextContent("ราคาถูกที่สุด");
    expect(container).toHaveTextContent("ขายดีที่สุด");
    rerender(<OfferHeader code="PT000001" comparable={false} />);
    expect(container).not.toHaveTextContent("ที่สุด");
  });
});
