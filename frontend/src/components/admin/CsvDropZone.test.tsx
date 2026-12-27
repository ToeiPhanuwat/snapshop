import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CsvDropZone } from "./CsvDropZone";

const onFiles = vi.fn();
const onRemove = vi.fn();
const csv = new File([new Uint8Array(1536)], "drpong.csv", { lastModified: Date.parse("2026-12-19T14:54:00Z") });
const input = () => screen.getByLabelText<HTMLInputElement>("ไฟล์ CSV ที่จัดกลุ่มแล้ว");
const zone = (file: File | null, disabled = false) => (
  <CsvDropZone file={file} disabled={disabled} onFiles={onFiles} onRemove={onRemove} />
);

beforeEach(() => {
  onFiles.mockReset();
  onRemove.mockReset();
});

describe("CsvDropZone", () => {
  test("says what can be dropped and opens the file dialog from its text", () => {
    render(zone(null));
    expect(screen.getByText(".csv ครั้งละ 1 ไฟล์ ไม่เกิน 5 MB")).toBeInTheDocument();
    expect(screen.getByText("ลากไฟล์ CSV มาวางตรงไหนก็ได้ในหน้านี้").closest("label")).toHaveAttribute("for", input().id);
    expect(input().accept).toBe(".csv,text/csv");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("shows the chosen file's name, size and age, so that an old copy stands out", async () => {
    render(zone(csv));
    expect(screen.getByText("drpong.csv")).toBeInTheDocument();
    expect(screen.getByText("1.5 KB · แก้ไขล่าสุด 19 ธ.ค. 2569 21:54")).toBeInTheDocument();
    expect(screen.getByText("เปลี่ยนไฟล์")).toHaveAttribute("for", input().id);
    await userEvent.click(screen.getByRole("button", { name: "เอาไฟล์ออก" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  test("the same file can be chosen again after it was corrected", async () => {
    render(zone(csv));
    await userEvent.upload(input(), csv);
    expect(onFiles).toHaveBeenLastCalledWith([csv]);
    expect(input().value).toBe("");
    await userEvent.upload(input(), csv);
    expect(onFiles).toHaveBeenCalledTimes(2);
  });

  test("the keyboard stays on the file field when a file is chosen", () => {
    const { rerender } = render(zone(null));
    input().focus();
    rerender(zone(csv));
    expect(input()).toHaveFocus();
  });

  test("takes nothing while it is locked", () => {
    render(zone(csv, true));
    expect(input()).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "เอาไฟล์ออก" }));
    expect(onRemove).not.toHaveBeenCalled();
  });
});
