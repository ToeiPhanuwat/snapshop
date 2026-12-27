import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { addKeywordAction, importAction, previewImportAction, type ActionState } from "@/app/admin/actions";
import { MAX_CSV_BYTES } from "@/lib/csvFile";
import { CATEGORIES, deferred, dragOf, importPreview, importResult } from "@/test/fixtures";
import { ImportForm } from "./ImportForm";

vi.mock("@/app/admin/actions", () => ({ addKeywordAction: vi.fn(), importAction: vi.fn(), previewImportAction: vi.fn() }));

const importFile = vi.mocked(importAction);
const preview = vi.mocked(previewImportAction);
const scrollIntoView = vi.fn();
const csvFile = (name: string) => new File(["รหัสสินค้า\n1"], name, { type: "text/csv" });
const csv = csvFile("drpong.csv");
const other = csvFile("other.csv");

const input = () => screen.getByLabelText<HTMLInputElement>(/ไฟล์ CSV/);
const keyword = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "คำค้นของไฟล์นี้" });
const previewButton = () => screen.getByRole("button", { name: /พรีวิว/ });
const importButton = () => screen.getByRole("button", { name: /นำเข้า/ });
const queryImportButton = () => screen.queryByRole("button", { name: /นำเข้า/ });
const cancelButton = () => screen.getByRole("button", { name: "ยกเลิก" });
const addKeywordToggle = () => screen.getByRole("button", { name: "เพิ่มคำค้นใหม่" });
const closeKeywordForm = () => screen.getByRole("button", { name: "ปิดฟอร์มเพิ่มคำค้น" });
const card = () => screen.getByRole("region", { name: "เลือกคำค้นและไฟล์" });
const previewed = () => screen.getByRole("region", { name: "พรีวิว" });
const drop = (...files: File[]) => fireEvent.drop(document.body, { dataTransfer: dragOf(...files) });
const sent = (action: typeof preview, call = 0) => Object.fromEntries(action.mock.calls[call][1]);

beforeEach(() => {
  importFile.mockReset();
  preview.mockReset();
  preview.mockResolvedValue({ ok: true, message: "", preview: importPreview({ rowCount: 192 }) });
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});

/** A file chosen once the keyword is known; its preview starts by itself. */
async function previewFile() {
  render(<ImportForm categories={CATEGORIES} />);
  await userEvent.selectOptions(keyword(), "EUCERIN");
  await userEvent.upload(input(), csv);
}

describe("ImportForm: choosing a file", () => {
  test("asks for a file first, says what it must hold, and cannot import without a preview", () => {
    render(<ImportForm categories={CATEGORIES} />);
    expect(previewButton()).toBeDisabled();
    expect(previewButton()).toHaveTextContent(/^ดูพรีวิว$/);
    expect(queryImportButton()).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("คอลัมน์ที่ต้องมี 14 คอลัมน์")).toBeInTheDocument();
    // The columns that the backend's CsvImportParser refuses a file without
    expect([...screen.getByText("namePrefix").closest("ul")!.children].map((column) => column.textContent)).toEqual([
      "รหัสสินค้า", "namePrefix", "ชื่อสินค้า", "ราคา", "ขาย", "ชื่อร้านค้า", "อัตราค่าคอมมิชชัน", "คอมมิชชัน",
      "ลิงก์สินค้า", "ลิงก์ข้อเสนอ", "รหัสกลุ่ม", "ชื่อกลุ่ม", "รหัสกลุ่มตามกฎ", "ชื่อกลุ่มตามกฎ",
    ]);
    expect(screen.queryByText("วิธีจัดกลุ่ม")).not.toBeInTheDocument();
  });

  test("a chosen file is previewed at once; everything is locked meanwhile and nothing is imported", async () => {
    const answer = deferred<ActionState>();
    preview.mockReturnValue(answer.promise);
    await previewFile();

    expect(screen.getByText("drpong.csv")).toBeInTheDocument();
    expect(previewButton()).toBeDisabled();
    expect(previewButton()).toHaveTextContent("กำลังคำนวณพรีวิว…");
    expect(input()).toBeDisabled();
    expect(keyword()).toBeDisabled();
    expect(addKeywordToggle()).toBeDisabled();
    expect(screen.getByRole("button", { name: "เอาไฟล์ออก" })).toBeDisabled();
    expect(preview).toHaveBeenCalledOnce();
    expect(sent(preview)).toEqual({ file: csv, category: "EUCERIN" });

    answer.resolve({ ok: true, message: "", preview: importPreview({ rowCount: 192 }) });
    expect(await screen.findByText("192")).toBeInTheDocument();
    expect(within(previewed()).getByRole("heading", { name: "พรีวิว Eucerin" })).toBeInTheDocument();
    expect(within(previewed()).getByText("drpong.csv").closest("p")).toHaveTextContent("drpong.csv เข้าคำค้น Eucerin");
    expect(input()).toBeEnabled();
    expect(importFile).not.toHaveBeenCalled();
  });

  test("a file dropped anywhere on the page is taken and previewed", async () => {
    render(<ImportForm categories={CATEGORIES} />);
    await userEvent.selectOptions(keyword(), "Dr. PONG");
    drop(csv);
    expect(await screen.findByText("192")).toBeInTheDocument();
    expect(sent(preview)).toEqual({ file: csv, category: "DRPONG" });
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(card());
  });

  test("a drag over the page says what the drop would do", async () => {
    render(<ImportForm categories={CATEGORIES} />);
    await userEvent.selectOptions(keyword(), "Dr. PONG");
    expect(screen.queryByText("วางไฟล์ CSV ได้เลย")).not.toBeInTheDocument();
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(csv) });
    expect(screen.getByText("วางไฟล์ CSV ได้เลย")).toBeInTheDocument();
    expect(screen.getByText("จะคำนวณพรีวิวของ Dr. PONG ให้ทันที")).toBeInTheDocument();
  });

  test("no keyword is chosen for the admin; without one nothing is sent, and choosing one waits for the button", async () => {
    render(<ImportForm categories={CATEGORIES} />);
    expect(keyword()).toHaveValue("");
    expect(keyword()).not.toHaveAccessibleDescription();
    expect([...keyword().querySelectorAll("optgroup")].map((group) => group.label)).toEqual([
      "สกินแคร์และความงาม",
      "แก็ดเจ็ตและไอที",
    ]);

    drop(csv);
    expect(previewButton()).toBeDisabled();
    expect(keyword()).toHaveAccessibleDescription("เลือกคำค้นก่อน จึงจะดูพรีวิวได้");

    await userEvent.selectOptions(keyword(), "Dr. PONG");
    expect(keyword()).not.toHaveAccessibleDescription();
    expect(preview).not.toHaveBeenCalled();
    await userEvent.click(previewButton());
    expect(sent(preview)).toEqual({ file: csv, category: "DRPONG" });
  });

  test("another file takes the place of the first and its preview", async () => {
    await previewFile();
    const answer = deferred<ActionState>();
    preview.mockReturnValue(answer.promise);
    drop(other);
    expect(screen.queryByText("192")).not.toBeInTheDocument();
    expect(queryImportButton()).not.toBeInTheDocument();
    expect(screen.queryByText("drpong.csv")).not.toBeInTheDocument();
    expect(sent(preview, 1)).toEqual({ file: other, category: "EUCERIN" });
    answer.resolve({ ok: true, message: "", preview: importPreview({ rowCount: 77 }) });
    expect(await screen.findByText("77")).toBeInTheDocument();
  });

  test("choosing another keyword drops the preview but keeps the file, and waits for the button", async () => {
    await previewFile();
    await userEvent.selectOptions(keyword(), "IPHONE");
    expect(screen.queryByText("192")).not.toBeInTheDocument();
    expect(screen.getByText("drpong.csv")).toBeInTheDocument();
    expect(preview).toHaveBeenCalledOnce();
    await userEvent.click(previewButton());
    expect(sent(preview, 1)).toEqual({ file: csv, category: "IPHONE" });
  });

  test.each([
    ["another kind of file", [csvFile("drpong.xlsx")], /"drpong\.xlsx" ไม่ใช่ \.csv/],
    ["several files", [other, csv], /วางได้ครั้งละ 1 ไฟล์ \(วางมา 2 ไฟล์\)/],
    ["a file too large to send", [new File([new Uint8Array(MAX_CSV_BYTES + 1)], "big.csv")], /"big\.csv" ใหญ่ 5\.0 MB เกิน 5 MB/],
  ])("refuses %s, says why and leaves the preview as it was", async (_, files, why) => {
    await previewFile();
    scrollIntoView.mockReset();
    drop(...files);
    expect(within(card()).getByRole("status")).toHaveTextContent(why);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(preview).toHaveBeenCalledOnce();
    expect(within(card()).getByText("drpong.csv")).toBeInTheDocument();
    expect(screen.getByText("192")).toBeInTheDocument();
    expect(importButton()).toBeEnabled();
  });

  test("the reason why a file was refused goes away with the next file", () => {
    render(<ImportForm categories={CATEGORIES} />);
    drop(csvFile("drpong.xlsx"));
    expect(screen.getByRole("status")).toHaveTextContent(/ไม่ใช่ \.csv/);
    drop(csv);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("closing the file dialog without a file changes nothing", async () => {
    await previewFile();
    fireEvent.change(input(), { target: { files: [] } });
    expect(screen.getByText("192")).toBeInTheDocument();
    expect(preview).toHaveBeenCalledOnce();
  });

  test("the file can be taken out again", async () => {
    render(<ImportForm categories={CATEGORIES} />);
    drop(csv);
    await userEvent.click(screen.getByRole("button", { name: "เอาไฟล์ออก" }));
    expect(screen.queryByText("drpong.csv")).not.toBeInTheDocument();
    expect(screen.getByText("ลากไฟล์ CSV มาวางตรงไหนก็ได้ในหน้านี้")).toBeInTheDocument();
  });
});

describe("ImportForm: previewing and importing", () => {
  test("imports the previewed file, shows the counts and is ready for a file of any keyword", async () => {
    const answer = deferred<ActionState>();
    importFile.mockReturnValue(answer.promise);
    await previewFile();
    expect(importButton()).toHaveTextContent(/^นำเข้าไฟล์นี้$/);
    await userEvent.click(importButton());

    expect(importButton()).toBeDisabled();
    expect(importButton()).toHaveTextContent("กำลังนำเข้า…");
    expect(cancelButton()).toBeDisabled();
    expect(input()).toBeDisabled();
    expect(keyword()).toBeDisabled();
    expect(sent(importFile)).toEqual({ file: csv, category: "EUCERIN" });

    scrollIntoView.mockReset();
    answer.resolve({
      ok: true,
      message: "นำเข้าสำเร็จ",
      result: importResult({
        rowCount: 1192, insertedCount: 12, priceChangedCount: 3, unchangedCount: 170, notInLatestCount: 7, newTypeCount: 2,
      }),
    });
    expect(await screen.findByText("นำเข้าสำเร็จ")).toBeInTheDocument();
    expect(screen.getByText("drpong.csv เข้าคำค้น Eucerin")).toBeInTheDocument();
    expect(screen.getAllByRole("definition").map((dd) => dd.textContent)).toEqual(["1,192", "12", "3", "170", "7", "2"]);
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(importFile).toHaveBeenCalledOnce();
    expect(keyword()).toHaveValue("");
    expect(screen.queryByText("drpong.csv")).not.toBeInTheDocument();
    expect(previewButton()).toBeDisabled();
    expect(queryImportButton()).not.toBeInTheDocument();

    drop(other);
    expect(screen.queryByText("นำเข้าสำเร็จ")).not.toBeInTheDocument();
    expect(preview).toHaveBeenCalledOnce();
  });

  test("a file dropped while one is being previewed or imported is not taken", async () => {
    const previewing = deferred<ActionState>();
    preview.mockReturnValue(previewing.promise);
    await previewFile();
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(other) });
    expect(screen.getByText("รอให้คำนวณพรีวิวเสร็จก่อน")).toBeInTheDocument();
    drop(other);
    previewing.resolve({ ok: true, message: "", preview: importPreview({ rowCount: 192 }) });
    expect(await screen.findByText("192")).toBeInTheDocument();

    const importing = deferred<ActionState>();
    importFile.mockReturnValue(importing.promise);
    await userEvent.click(importButton());
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(other) });
    expect(screen.getByText("รอให้นำเข้าเสร็จก่อน")).toBeInTheDocument();
    drop(other);
    importing.resolve({ ok: true, message: "นำเข้าสำเร็จ", result: importResult() });
    expect(await screen.findByText("นำเข้าสำเร็จ")).toBeInTheDocument();

    expect(preview).toHaveBeenCalledOnce();
    expect(importFile).toHaveBeenCalledOnce();
    expect(screen.queryByText("other.csv")).not.toBeInTheDocument();
  });

  test("a rejected file lists its problems and cannot be imported", async () => {
    preview.mockResolvedValue({
      ok: false,
      message: "ไฟล์นำเข้าไม่ถูกต้อง",
      errors: ["แถว 3: รหัสสินค้าไม่ใช่ตัวเลข ''", "แถว 9: รหัสสินค้าซ้ำกับแถว 8"],
    });
    await previewFile();
    expect(await screen.findByText("แถว 3: รหัสสินค้าไม่ใช่ตัวเลข ''")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ไฟล์นำเข้าไม่ถูกต้อง — พบ 2 จุด แก้ในไฟล์ให้ครบ แล้ววางไฟล์ใหม่");
    expect(queryImportButton()).not.toBeInTheDocument();
  });

  test("cancelling drops the preview and the file but keeps the keyword", async () => {
    await previewFile();
    await userEvent.click(cancelButton());
    expect(screen.queryByText("192")).not.toBeInTheDocument();
    expect(screen.queryByText("drpong.csv")).not.toBeInTheDocument();
    expect(keyword()).toHaveValue("EUCERIN");
    expect(previewButton()).toBeDisabled();
    expect(importFile).not.toHaveBeenCalled();
  });

  test("a refused import says why beside its button and keeps the preview for another try", async () => {
    importFile.mockResolvedValue({ ok: false, message: "มีการนำเข้าอื่นอยู่" });
    await previewFile();
    await userEvent.click(importButton());
    expect(await within(previewed()).findByRole("status")).toHaveTextContent(/^มีการนำเข้าอื่นอยู่$/);
    expect(within(card()).queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("192")).toBeInTheDocument();
    expect(keyword()).toHaveValue("EUCERIN");
    expect(importButton()).toBeEnabled();

    importFile.mockReturnValue(deferred<ActionState>().promise);
    await userEvent.click(importButton());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("a file that cannot be sent is reported and the form works again", async () => {
    preview.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await previewFile();
    expect(await screen.findByText(/ส่งไฟล์ไม่ได้/)).toBeInTheDocument();
    expect(previewButton()).toBeEnabled();

    await userEvent.click(previewButton());
    expect(await screen.findByRole("button", { name: "นำเข้าไฟล์นี้" })).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("the reason for a refusal goes away with the keyword it was about", async () => {
    preview.mockResolvedValueOnce({ ok: false, message: "ทุกแถวอยู่กับคำค้นอื่นแล้ว" });
    await previewFile();
    expect(await screen.findByText("ทุกแถวอยู่กับคำค้นอื่นแล้ว")).toBeInTheDocument();
    await userEvent.selectOptions(keyword(), "IPHONE");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

async function addCeraVe() {
  await userEvent.click(addKeywordToggle());
  await userEvent.type(screen.getByLabelText(/^รหัส/), "cerave");
  await userEvent.type(screen.getByLabelText(/^ชื่อที่แสดง/), "CeraVe");
  await userEvent.click(screen.getByRole("button", { name: "เพิ่มคำค้น" }));
}

describe("ImportForm: a new keyword", () => {
  test("a keyword just added is chosen for the file and its form closes", async () => {
    vi.mocked(addKeywordAction).mockResolvedValue({ ok: true, message: "เพิ่ม CeraVe แล้ว" });
    const { rerender } = render(<ImportForm categories={CATEGORIES} />);
    expect(screen.queryByLabelText(/^รหัส/)).not.toBeInTheDocument();
    await addCeraVe();
    expect(await screen.findByText("เพิ่ม CeraVe แล้ว และเลือกให้ไฟล์นี้")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^รหัส/)).not.toBeInTheDocument();

    const [beauty, ...rest] = CATEGORIES;
    rerender(
      <ImportForm
        categories={[{ ...beauty, keywords: [...beauty.keywords, { code: "CERAVE", name: "CeraVe" }] }, ...rest]}
      />,
    );
    expect(keyword()).toHaveValue("CERAVE");

    await userEvent.selectOptions(keyword(), "EUCERIN");
    expect(screen.queryByText(/เลือกให้ไฟล์นี้/)).not.toBeInTheDocument();
  });

  test("while it is being added everything else waits, and a refusal is shown with the preview still there", async () => {
    const answer = deferred<ActionState>();
    vi.mocked(addKeywordAction).mockReturnValue(answer.promise);
    await previewFile();
    await addCeraVe();

    for (const control of [closeKeywordForm(), keyword(), input(), importButton(), cancelButton()]) {
      expect(control).toBeDisabled();
    }
    expect(importButton()).toHaveTextContent(/^นำเข้าไฟล์นี้$/);
    expect(screen.getByRole("button", { name: "กำลังเพิ่ม…" })).toBeDisabled();
    fireEvent.dragOver(document.body, { dataTransfer: dragOf(other) });
    expect(screen.getByText("รอให้เพิ่มคำค้นเสร็จก่อน")).toBeInTheDocument();
    drop(other);
    expect(preview).toHaveBeenCalledOnce();

    answer.resolve({ ok: false, message: "มีคำค้นรหัส CERAVE แล้ว" });
    expect(await screen.findByText("มีคำค้นรหัส CERAVE แล้ว")).toBeInTheDocument();
    expect(screen.getByText("192")).toBeInTheDocument();
    expect(keyword()).toHaveValue("EUCERIN");
    expect(closeKeywordForm()).toBeEnabled();
    expect(importButton()).toBeEnabled();
  });

  test("the form for it can be closed again, and is locked while a file is on its way", async () => {
    preview.mockReturnValue(deferred<ActionState>().promise);
    render(<ImportForm categories={CATEGORIES} />);
    await userEvent.selectOptions(keyword(), "EUCERIN");
    await userEvent.click(addKeywordToggle());
    await userEvent.click(closeKeywordForm());
    expect(screen.queryByLabelText(/^รหัส/)).not.toBeInTheDocument();

    await userEvent.click(addKeywordToggle());
    drop(csv);
    expect(screen.getByLabelText(/^รหัส/)).toBeDisabled();
  });
});
