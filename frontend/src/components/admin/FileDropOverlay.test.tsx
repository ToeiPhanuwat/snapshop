import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { FileDropOverlay } from "./FileDropOverlay";

describe("FileDropOverlay", () => {
  test("is not there without a drag", () => {
    const { container } = render(<FileDropOverlay count={0} busy={null} keywordName="Dr. PONG" />);
    expect(container).toBeEmptyDOMElement();
  });

  test("says that the preview follows when the keyword is known", () => {
    render(<FileDropOverlay count={1} busy={null} keywordName="Dr. PONG" />);
    expect(screen.getByText("วางไฟล์ CSV ได้เลย")).toBeInTheDocument();
    expect(screen.getByText("จะคำนวณพรีวิวของ Dr. PONG ให้ทันที")).toBeInTheDocument();
  });

  test("says that the keyword is still to be chosen", () => {
    render(<FileDropOverlay count={1} busy={null} keywordName="" />);
    expect(screen.getByText("แล้วเลือกคำค้นเพื่อดูพรีวิว")).toBeInTheDocument();
  });

  test("warns before several files are dropped", () => {
    render(<FileDropOverlay count={3} busy={null} keywordName="Dr. PONG" />);
    expect(screen.getByText("วางได้ครั้งละ 1 ไฟล์")).toBeInTheDocument();
    expect(screen.getByText("กำลังลากอยู่ 3 ไฟล์")).toBeInTheDocument();
  });

  test.each([
    ["preview", "รอให้คำนวณพรีวิวเสร็จก่อน"],
    ["import", "รอให้นำเข้าเสร็จก่อน"],
    ["keyword", "รอให้เพิ่มคำค้นเสร็จก่อน"],
  ] as const)("takes no file while busy with the %s, however many are dragged", (busy, why) => {
    render(<FileDropOverlay count={2} busy={busy} keywordName="Dr. PONG" />);
    expect(screen.getByText("ตอนนี้วางไฟล์ไม่ได้")).toBeInTheDocument();
    expect(screen.getByText(why)).toBeInTheDocument();
  });
});
