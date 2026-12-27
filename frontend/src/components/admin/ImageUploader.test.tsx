import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { lookupImageTargetsAction, uploadImageAction } from "@/app/admin/actions";
import { deferred, dragOf, imageTarget } from "@/test/fixtures";
import { ImageUploader } from "./ImageUploader";

vi.mock("@/app/admin/actions", () => ({ lookupImageTargetsAction: vi.fn(), uploadImageAction: vi.fn() }));

const lookup = vi.mocked(lookupImageTargetsAction);
const upload = vi.mocked(uploadImageAction);

const picture = (name: string, type = "image/jpeg") => new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type });

beforeEach(() => {
  lookup.mockReset();
  upload.mockReset();
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  // only item 111 is in the system
  lookup.mockImplementation(async (ids) => ids.filter((id) => id === 111).map((itemId) => imageTarget({ itemId })));
});

async function choose(...files: File[]) {
  await userEvent.upload(screen.getByLabelText("เลือกไฟล์รูปสินค้า"), files);
}

const row = (fileName: string) => screen.getByText(fileName).closest("tr")!;
const uploadButton = () => screen.getByRole("button", { name: /อัปโหลดรูปที่พบรหัส/ });

describe("ImageUploader", () => {
  test("reads the item id from each file name and shows which item it belongs to", async () => {
    render(<ImageUploader />);
    await choose(picture("111.jpg"), picture("999.png", "image/png"), picture("SKU-1.webp", "image/webp"));

    await waitFor(() => expect(within(row("111.jpg")).getByText("พบรหัสสินค้า")).toBeInTheDocument());
    expect(lookup).toHaveBeenCalledWith([111, 999]);
    expect(within(row("111.jpg")).getByText("Dr.PONG Serum 15ml")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText(/Shop A · ยังไม่มีรูป/)).toBeInTheDocument();
    expect(within(row("999.png")).getByText('ไม่พบสินค้ารหัส "999" ในระบบ')).toBeInTheDocument();
    expect(within(row("SKU-1.webp")).getByText("ไม่พบรหัสสินค้า")).toBeInTheDocument();
    expect(uploadButton()).toHaveTextContent("อัปโหลดรูปที่พบรหัส (1)");
  });

  test("refuses files that are not JPG, PNG or WEBP, or are over 5MB, and names them", async () => {
    render(<ImageUploader />);
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "111.jpg", { type: "image/jpeg" });
    await userEvent.upload(screen.getByLabelText("เลือกไฟล์รูปสินค้า"), [picture("1.gif", "image/gif"), big], {
      applyAccept: false,
    });

    expect(screen.getByRole("status")).toHaveTextContent('ไฟล์ "1.gif" ไม่รองรับ');
    expect(screen.getByRole("status")).toHaveTextContent('ไฟล์ "111.jpg" มีขนาดใหญ่เกิน 5MB');
    expect(screen.getByText("ยังไม่มีรูปที่รออัปโหลด")).toBeInTheDocument();
    expect(lookup).not.toHaveBeenCalled();
  });

  test("pictures dropped beside the box join the list too", async () => {
    render(<ImageUploader />);
    fireEvent.drop(document.body, { dataTransfer: dragOf(picture("111.jpg"), picture("notes.txt", "text/plain")) });

    await waitFor(() => expect(within(row("111.jpg")).getByText("พบรหัสสินค้า")).toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent('ไฟล์ "notes.txt" ไม่รองรับ');
  });

  test("takes no picture while the others are being uploaded", async () => {
    const answer = deferred<Awaited<ReturnType<typeof uploadImageAction>>>();
    upload.mockReturnValue(answer.promise);
    render(<ImageUploader />);
    await choose(picture("111.jpg"));
    await waitFor(() => expect(uploadButton()).toBeEnabled());
    await userEvent.click(uploadButton());

    fireEvent.drop(document.body, { dataTransfer: dragOf(picture("222.jpg")) });
    expect(screen.queryByText("222.jpg")).not.toBeInTheDocument();

    answer.resolve({ ok: true, target: imageTarget({ itemId: 111 }) });
    await waitFor(() => expect(within(row("111.jpg")).getByText("อัปเดตสำเร็จ")).toBeInTheDocument());
    fireEvent.drop(document.body, { dataTransfer: dragOf(picture("222.jpg")) });
    expect(screen.getByText("222.jpg")).toBeInTheDocument();
  });

  test("an edited item id is looked up again", async () => {
    render(<ImageUploader />);
    await choose(picture("photo.jpg"));
    await waitFor(() => expect(within(row("photo.jpg")).getByText("ไม่พบรหัสสินค้า")).toBeInTheDocument());

    const input = within(row("photo.jpg")).getByRole("textbox");
    await userEvent.clear(input);
    await userEvent.type(input, "111{Enter}");

    await waitFor(() => expect(within(row("photo.jpg")).getByText("พบรหัสสินค้า")).toBeInTheDocument());
    expect(lookup).toHaveBeenLastCalledWith([111]);
  });

  test("a failed look-up is not shown as an unknown id, and Enter asks again", async () => {
    lookup.mockRejectedValueOnce(new Error("offline"));
    render(<ImageUploader />);
    await choose(picture("111.jpg"));

    await waitFor(() => expect(within(row("111.jpg")).getByText("ยังไม่รู้ว่ามีรหัสนี้หรือไม่")).toBeInTheDocument());
    expect(within(row("111.jpg")).getByText(/ตรวจรหัสสินค้าไม่สำเร็จ/)).toBeInTheDocument();

    await userEvent.type(within(row("111.jpg")).getByRole("textbox"), "{Enter}");

    await waitFor(() => expect(within(row("111.jpg")).getByText("พบรหัสสินค้า")).toBeInTheDocument());
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  test("uploads only the matched pictures and shows the item's new picture", async () => {
    upload.mockResolvedValue({ ok: true, target: imageTarget({ itemId: 111, uploadedImageUrl: "/product-images/111?v=1" }) });
    render(<ImageUploader />);
    await choose(picture("111.jpg"), picture("999.jpg"));
    await waitFor(() => expect(uploadButton()).toBeEnabled());

    await userEvent.click(uploadButton());

    await waitFor(() => expect(within(row("111.jpg")).getByText("อัปเดตสำเร็จ")).toBeInTheDocument());
    expect(upload).toHaveBeenCalledTimes(1);
    const sent = upload.mock.calls[0][0];
    expect(sent.get("itemId")).toBe("111");
    expect((sent.get("file") as File).name).toBe("111.jpg");
    expect(within(row("111.jpg")).getByText(/Shop A · รูปที่อัปโหลด/)).toBeInTheDocument();
    expect(within(row("111.jpg")).getByRole("textbox")).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("อัปเดตรูปสินค้าสำเร็จ 1 รูป");
  });

  test("a refused upload says why and can be sent again", async () => {
    upload.mockResolvedValueOnce({ ok: false, message: "รองรับเฉพาะไฟล์รูป JPG, PNG, WEBP" });
    render(<ImageUploader />);
    await choose(picture("111.jpg"));
    await waitFor(() => expect(uploadButton()).toBeEnabled());

    await userEvent.click(uploadButton());

    await waitFor(() => expect(within(row("111.jpg")).getByText("ไม่สำเร็จ")).toBeInTheDocument());
    expect(within(row("111.jpg")).getByText("รองรับเฉพาะไฟล์รูป JPG, PNG, WEBP")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("อัปเดตสำเร็จ 0 รูป, ไม่สำเร็จ 1 รูป");
    expect(uploadButton()).toHaveTextContent("(1)");
  });

  test("tells the admin when the feed picture will still be the one shown", async () => {
    lookup.mockResolvedValue([imageTarget({ itemId: 111, feedImageUrl: "https://cf/feed" })]);
    render(<ImageUploader />);
    await choose(picture("111.jpg"));

    await waitFor(() => expect(within(row("111.jpg")).getByText(/เว็บแสดงรูปจาก feed/)).toBeInTheDocument());
  });

  test("removes the unmatched rows, or all rows, and frees their previews", async () => {
    render(<ImageUploader />);
    await choose(picture("111.jpg"), picture("999.jpg"));
    await waitFor(() => expect(screen.getByRole("button", { name: "ลบรายการที่ไม่พบรหัส" })).toBeInTheDocument());

    await userEvent.click(screen.getByRole("button", { name: "ลบรายการที่ไม่พบรหัส" }));
    expect(screen.queryByText("999.jpg")).not.toBeInTheDocument();
    expect(screen.getByText("111.jpg")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "ล้างทั้งหมด" }));
    expect(screen.getByText("ยังไม่มีรูปที่รออัปโหลด")).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
