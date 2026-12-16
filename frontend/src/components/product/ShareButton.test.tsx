import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ShareButton } from "./ShareButton";

const writeText = vi.fn<(text: string) => Promise<void>>();
const button = () => screen.getByRole("button", { name: "แชร์สินค้านี้" });

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ShareButton", () => {
  test("copies the product's link on this site, says so, and hides the message again", async () => {
    writeText.mockResolvedValue();
    render(<ShareButton code="PT000003" name="Sunscreen 30ml" />);
    await act(async () => fireEvent.click(button()));

    expect(writeText).toHaveBeenCalledWith(
      `แนะนำสินค้า: Sunscreen 30ml ดูข้อเสนอราคาดีที่สุดได้ที่ ${window.location.origin}/types/PT000003`,
    );
    expect(screen.getByRole("status")).toHaveTextContent("คัดลอกลิงก์แนะนำสินค้าเรียบร้อยแล้ว");

    act(() => vi.advanceTimersByTime(2799));
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  test("cannot be clicked again while it is copying", async () => {
    let finish = () => {};
    writeText.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    render(<ShareButton code="PT000003" name="Sunscreen" />);
    fireEvent.click(button());
    expect(button()).toBeDisabled();
    fireEvent.click(button());
    expect(writeText).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    expect(button()).toBeEnabled();
  });

  test("says nothing until the link has been copied", async () => {
    let finish = () => {};
    writeText.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    render(<ShareButton code="PT000003" name="Sunscreen" />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    fireEvent.click(button());
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(async () => finish());
  });

  test("a second copy keeps its message for the full time", async () => {
    writeText.mockResolvedValue();
    render(<ShareButton code="PT000003" name="Sunscreen" />);
    await act(async () => fireEvent.click(button()));
    act(() => vi.advanceTimersByTime(2000));
    await act(async () => fireEvent.click(button()));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  });

  test("says when the link could not be copied", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<ShareButton code="PT000003" name="Sunscreen" />);
    await act(async () => fireEvent.click(button()));
    expect(screen.getByRole("status")).toHaveTextContent("ไม่สามารถคัดลอกลิงก์ได้");
    expect(button()).toBeEnabled();
  });
});
