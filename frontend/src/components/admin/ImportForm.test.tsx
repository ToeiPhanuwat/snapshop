import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { importAction, previewImportAction, type ActionState } from "@/app/admin/actions";
import { deferred, importPreview, importResult } from "@/test/fixtures";
import { ImportForm } from "./ImportForm";

vi.mock("@/app/admin/actions", () => ({ importAction: vi.fn(), previewImportAction: vi.fn() }));

const importFile = vi.mocked(importAction);
const preview = vi.mocked(previewImportAction);
const csv = new File(["รหัสสินค้า\n1"], "drpong.csv", { type: "text/csv" });
const input = () => screen.getByLabelText<HTMLInputElement>(/ไฟล์ CSV/);
const previewButton = () => screen.getByRole("button", { name: /พรีวิว/ });
const importButton = () => screen.getByRole("button", { name: /นำเข้า/ });
const cancelButton = () => screen.getByRole("button", { name: "ยกเลิก" });

beforeEach(() => {
  importFile.mockReset();
  preview.mockReset();
  preview.mockResolvedValue({ ok: true, message: "", preview: importPreview({ rowCount: 192 }) });
});

async function previewFile() {
  render(<ImportForm />);
  await userEvent.upload(input(), csv);
  await userEvent.click(previewButton());
}

describe("ImportForm", () => {
  test("asks for a file first and cannot import without a preview", () => {
    render(<ImportForm />);
    expect(previewButton()).toBeDisabled();
    expect(previewButton()).toHaveTextContent(/^ดูพรีวิว$/);
    expect(screen.queryByRole("button", { name: /นำเข้า/ })).not.toBeInTheDocument();
    expect(screen.getByText(/รหัสกลุ่มตามกฎ, ชื่อกลุ่มตามกฎ/)).not.toHaveTextContent("วิธีจัดกลุ่ม");
  });

  test("previews the chosen file; everything is locked meanwhile and nothing is imported", async () => {
    const answer = deferred<ActionState>();
    preview.mockReturnValue(answer.promise);
    await previewFile();

    expect(previewButton()).toBeDisabled();
    expect(previewButton()).toHaveTextContent("กำลังคำนวณพรีวิว…");
    expect(input()).toBeDisabled();
    expect(preview.mock.calls[0][1].get("file")).toBe(csv);

    answer.resolve({ ok: true, message: "", preview: importPreview({ rowCount: 192 }) });
    expect(await screen.findByText("192")).toBeInTheDocument();
    expect(screen.getByText(/ยังไม่มีอะไรถูกบันทึก/)).toBeInTheDocument();
    expect(importFile).not.toHaveBeenCalled();
  });

  test("imports the same file after the preview, shows the counts and is ready for the next file", async () => {
    const answer = deferred<ActionState>();
    importFile.mockReturnValue(answer.promise);
    await previewFile();
    await userEvent.click(importButton());

    expect(importButton()).toBeDisabled();
    expect(importButton()).toHaveTextContent("กำลังนำเข้า…");
    expect(cancelButton()).toBeDisabled();
    expect(input()).toBeDisabled();
    expect(importFile.mock.calls[0][1].get("file")).toBe(csv);

    answer.resolve({
      ok: true,
      message: "นำเข้าสำเร็จ",
      result: importResult({
        rowCount: 192, insertedCount: 12, priceChangedCount: 3, unchangedCount: 170, notInLatestCount: 7, newTypeCount: 2,
      }),
    });
    expect(await screen.findByText("นำเข้าสำเร็จ")).toBeInTheDocument();
    expect(screen.getAllByRole("definition").map((dd) => dd.textContent)).toEqual(["192", "12", "3", "170", "7", "2"]);
    expect(importFile).toHaveBeenCalledTimes(1);
    expect(input().files).toHaveLength(0);
    expect(previewButton()).toBeDisabled();
    expect(screen.queryByRole("button", { name: /นำเข้า/ })).not.toBeInTheDocument();
  });

  test("a rejected file shows its row errors and cannot be imported", async () => {
    preview.mockResolvedValue({ ok: false, message: "ไฟล์นำเข้าไม่ถูกต้อง", errors: ["แถว 3: ไม่มีราคา"] });
    await previewFile();
    expect(await screen.findByText("แถว 3: ไม่มีราคา")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /นำเข้า/ })).not.toBeInTheDocument();
  });

  test("choosing another file drops the preview of the first", async () => {
    await previewFile();
    expect(importButton()).toBeEnabled();
    expect(importButton()).toHaveTextContent(/^นำเข้าไฟล์นี้$/);
    await userEvent.upload(input(), new File(["x"], "other.csv", { type: "text/csv" }));
    expect(screen.queryByText("192")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /นำเข้า/ })).not.toBeInTheDocument();
    expect(previewButton()).toBeEnabled();
  });

  test("cancelling drops the preview and the file", async () => {
    await previewFile();
    await userEvent.click(cancelButton());
    expect(screen.queryByText("192")).not.toBeInTheDocument();
    expect(input().files).toHaveLength(0);
    expect(previewButton()).toBeDisabled();
    expect(importFile).not.toHaveBeenCalled();
  });

  test("a refused import keeps the preview so the admin can try again", async () => {
    importFile.mockResolvedValue({ ok: false, message: "มีการนำเข้าอื่นอยู่" });
    await previewFile();
    await userEvent.click(importButton());
    expect(await screen.findByText("มีการนำเข้าอื่นอยู่")).toBeInTheDocument();
    expect(importButton()).toBeEnabled();
  });

  test("a file that cannot be sent is reported and the form works again", async () => {
    preview.mockRejectedValue(new TypeError("Failed to fetch"));
    await previewFile();
    expect(await screen.findByText(/ส่งไฟล์ไม่ได้/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveClass("text-rose-700");
    expect(previewButton()).toBeEnabled();
  });

  test("the last message goes away as soon as the file is sent again", async () => {
    preview.mockResolvedValueOnce({ ok: false, message: "ไฟล์นำเข้าไม่ถูกต้อง" });
    await previewFile();
    expect(await screen.findByText("ไฟล์นำเข้าไม่ถูกต้อง")).toBeInTheDocument();

    const answer = deferred<ActionState>();
    preview.mockReturnValue(answer.promise);
    await userEvent.click(previewButton());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    answer.resolve({ ok: true, message: "", preview: importPreview() });
    expect(await screen.findByRole("button", { name: "นำเข้าไฟล์นี้" })).toBeEnabled();
  });
});
