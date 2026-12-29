import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { lookupImageTargetsAction, uploadImageAction } from "@/app/admin/actions";
import { deferred, dragOf, fileInFolder, folderOf, imageTarget } from "@/test/fixtures";
import { ImageUploader } from "./ImageUploader";

vi.mock("@/app/admin/actions", () => ({ lookupImageTargetsAction: vi.fn(), uploadImageAction: vi.fn() }));

type Answer = Awaited<ReturnType<typeof uploadImageAction>>;
const lookup = vi.mocked(lookupImageTargetsAction);
const upload = vi.mocked(uploadImageAction);
const scrollIntoView = vi.fn();

const picture = (name: string, type = "image/jpeg") => new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const row = (path: string) => screen.getByLabelText(`รหัสสินค้าของ ${path}`).closest("li")!;
const idOf = (path: string) => screen.getByLabelText<HTMLInputElement>(`รหัสสินค้าของ ${path}`);
const rowCount = () => screen.queryAllByLabelText(/^รหัสสินค้าของ /).length;
const drop = (...things: Parameters<typeof dragOf>) => fireEvent.drop(document.body, { dataTransfer: dragOf(...things) });
const dragOver = (...things: Parameters<typeof dragOf>) => fireEvent.dragOver(document.body, { dataTransfer: dragOf(...things) });
const group = (label: string, count: number) =>
  within(screen.getByRole("group", { name: "กรองตามสถานะ" })).getByRole("button", { name: new RegExp(`^${label} ?${count}$`) });
const sentFiles = () => upload.mock.calls.map(([body]) => (body.get("file") as File).name);

beforeEach(() => {
  let previews = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++previews}`);
  URL.revokeObjectURL = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView.mockReset();
  upload.mockReset().mockImplementation(async (body) => ({ ok: true, target: imageTarget({ itemId: Number(body.get("itemId")) }) }));
  // items 111, 222 and 333 are in the system
  lookup
    .mockReset()
    .mockImplementation(async (ids) => ids.filter((id) => [111, 222, 333].includes(id)).map((itemId) => imageTarget({ itemId })));
});

/** The list with these pictures, once every id is checked. */
async function listed(...things: Parameters<typeof dragOf>) {
  const view = render(<ImageUploader />);
  drop(...things);
  await waitFor(() => expect(screen.getByRole("heading", { name: "รายการรูป" })).toBeInTheDocument());
  await waitFor(() => expect(screen.queryByText("กำลังตรวจรหัส")).not.toBeInTheDocument());
  return view;
}

describe("ImageUploader: adding pictures", () => {
  test("explains the file names while there is no picture", async () => {
    render(<ImageUploader />);
    expect(screen.getByText(/ใช้รหัสสินค้าเป็นชื่อไฟล์/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Export รหัสไม่มีรูป" })).toHaveAttribute("href", "/admin/image-export");
    expect(screen.queryByRole("region", { name: "รายการรูป" })).not.toBeInTheDocument();

    expect(screen.getByText("ลากรูปหรือทั้งโฟลเดอร์มาวางตรงไหนก็ได้ในหน้านี้")).toBeInTheDocument();
    expect(screen.getByText("JPG, PNG, WEBP ไม่เกิน 5 MB ต่อรูป ครั้งละไม่เกิน 500 รูป")).toBeInTheDocument();

    await userEvent.upload(screen.getByLabelText("เลือกรูป"), [picture("111.jpg")]);
    expect(screen.queryByText(/ใช้รหัสสินค้าเป็นชื่อไฟล์/)).not.toBeInTheDocument();
    expect(screen.getByText("ลากรูปหรือโฟลเดอร์มาวางเพิ่มตรงไหนก็ได้ในหน้านี้")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "ปิดข้อความ" })).not.toBeInTheDocument();
  });

  test("says of a new picture that its id is being checked", async () => {
    const answer = deferred<ReturnType<typeof imageTarget>[]>();
    lookup.mockReturnValueOnce(answer.promise);
    render(<ImageUploader />);
    drop(picture("111.jpg"));
    expect(within(row("111.jpg")).getByText("กำลังตรวจรหัส")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText("กำลังหาสินค้า…")).toBeInTheDocument();

    answer.resolve([imageTarget({ itemId: 111 })]);
    expect(await within(row("111.jpg")).findByText("พร้อมนำเข้า")).toBeInTheDocument();
  });

  test("closing the browser's window without choosing a file changes nothing", async () => {
    render(<ImageUploader />);
    drop(picture("1.gif", "image/gif"));
    fireEvent.change(screen.getByLabelText("เลือกรูป"), { target: { files: [] } });
    expect(screen.getByText("ใช้ไม่ได้ 1 ไฟล์")).toBeInTheDocument();
  });

  test("reads the item id from each file name and shows which item it belongs to", async () => {
    render(<ImageUploader />);
    await userEvent.upload(screen.getByLabelText("เลือกรูป"), [
      picture("111.jpg"),
      picture("999.png", "image/png"),
      picture("SKU-1.webp", "image/webp"),
    ]);

    await waitFor(() => expect(within(row("111.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument());
    expect(lookup).toHaveBeenCalledExactlyOnceWith([111, 999]);
    expect(within(row("111.jpg")).getByText("Dr.PONG Serum 15ml")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText("Shop A")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText("111.jpg · 3 B")).toBeInTheDocument();
    expect(within(row("111.jpg")).queryByRole("button", { name: "ใช้รูปนี้" })).not.toBeInTheDocument();
    expect(within(row("999.png")).getByText("ไม่พบรหัสนี้")).toBeInTheDocument();
    expect(within(row("999.png")).getByText("แก้รหัสในช่อง แล้วกด Enter")).toBeInTheDocument();
    expect(within(row("999.png")).getByText("ยังไม่รู้ว่าเป็นสินค้าไหน")).toBeInTheDocument();
    expect(within(row("SKU-1.webp")).getByText("ยังไม่มีรหัส")).toBeInTheDocument();
    expect(within(row("SKU-1.webp")).getByText(/ชื่อไฟล์ไม่ใช่รหัสสินค้า/)).toBeInTheDocument();
    expect(idOf("SKU-1.webp")).toHaveValue("");
    expect(button("นำเข้า 1 รูป")).toBeEnabled();
    expect(screen.getByText("ต้องแก้ก่อน 2 รูป").parentElement).toHaveTextContent("นำเข้าได้ 1 จาก 3 รูป");
    expect(screen.queryByRole("button", { name: /^ล้างที่สำเร็จ/ })).not.toBeInTheDocument();
  });

  test("shows the picture the site has beside the new one, and what the import changes", async () => {
    lookup.mockResolvedValue([
      imageTarget({ itemId: 111 }),
      imageTarget({ itemId: 222, displayName: "Toner", uploadedImageUrl: "/product-images/222?v=1" }),
      imageTarget({ itemId: 333, displayName: "Cream", feedImageUrl: "https://cf/feed", uploadedImageUrl: "/product-images/333?v=1" }),
    ]);
    await listed(picture("111.jpg"), picture("222.jpg"), picture("333.jpg"));

    expect(within(row("111.jpg")).getByText("ยังไม่มีรูป")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByAltText("รูปใหม่ 111.jpg")).toHaveAttribute("src", "blob:1");
    expect(within(row("222.jpg")).getByAltText("รูปเดิมของ Toner")).toHaveAttribute("src", "/product-images/222?v=1");
    expect(within(row("222.jpg")).getByText("จะแทนรูปเดิม")).toBeInTheDocument();
    expect(within(row("333.jpg")).getByAltText("รูปเดิมของ Cream")).toHaveAttribute("src", "https://cf/feed");
    expect(within(row("333.jpg")).getByText("เว็บจะยังแสดงรูปจาก feed")).toBeInTheDocument();
  });

  test("warns that a new picture takes the old one from the items that share it", async () => {
    const shared = { uploadedImageUrl: "/product-images/1?v=1", sharedCount: 1204 };
    lookup.mockResolvedValue([
      imageTarget({ itemId: 111, ...shared }),
      imageTarget({ itemId: 222, ...shared, feedImageUrl: "https://cf/feed" }),
    ]);
    await listed(picture("111.jpg"), picture("222.jpg"));

    const warning = "อีก 1,204 รายการที่ใช้รูปนี้จะไม่มีรูปจนกว่าจะ REVIEW ใหม่";
    expect(within(row("111.jpg")).getByText(`จะแทนรูปเดิม ${warning}`)).toBeInTheDocument();
    expect(within(row("222.jpg")).getByText(`เว็บจะยังแสดงรูปจาก feed ${warning}`)).toBeInTheDocument();
  });

  test("names the picked files it cannot use, takes the others, and the message can be closed", async () => {
    await listed(picture("1.gif", "image/gif"), new File([new Uint8Array(5 * 1024 * 1024 + 1)], "222.jpg", { type: "image/jpeg" }), picture("111.jpg"));

    expect(screen.getByText("ใช้ไม่ได้ 2 ไฟล์ อีก 1 รูปเพิ่มเข้ารายการแล้ว")).toBeInTheDocument();
    expect(screen.getByText(/ไฟล์ "1.gif" ไม่รองรับ/)).toBeInTheDocument();
    expect(screen.getByText('ไฟล์ "222.jpg" มีขนาดใหญ่เกิน 5MB')).toBeInTheDocument();
    expect(rowCount()).toBe(1);

    await userEvent.click(button("ปิดข้อความ"));
    expect(screen.queryByText(/ใช้ไม่ได้/)).not.toBeInTheDocument();
  });

  test("lists nothing when no picked file can be used", () => {
    render(<ImageUploader />);
    drop(picture("1.gif", "image/gif"));
    expect(screen.getByText("ใช้ไม่ได้ 1 ไฟล์")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "รายการรูป" })).not.toBeInTheDocument();
    expect(lookup).not.toHaveBeenCalled();
  });

  test("says while something is dragged over the page that it can be dropped", () => {
    render(<ImageUploader />);
    expect(screen.queryByText("วางรูปหรือโฟลเดอร์ได้เลย")).not.toBeInTheDocument();
    dragOver(folderOf("new"));
    expect(screen.getByText("วางรูปหรือโฟลเดอร์ได้เลย")).toBeInTheDocument();
  });

  test("refuses more than 500 pictures at once and says how many there were", () => {
    render(<ImageUploader />);
    drop(...Array.from({ length: 501 }, (_, i) => picture(`${i + 1}.jpg`)));
    expect(screen.getByText(/^เลือกมา 501 รูป รับได้ครั้งละไม่เกิน 500 รูป ยังไม่ได้เพิ่มรูปใดเข้ารายการ เลือกใหม่ทีละชุด$/)).toBeInTheDocument();
    expect(rowCount()).toBe(0);
  });
});

describe("ImageUploader: folders", () => {
  test("a dropped folder gives the pictures of every folder in it and says what it skipped", async () => {
    await listed(folderOf("new", picture("111.jpg"), new File(["x"], "Thumbs.db"), folderOf("cream", picture("222.jpg"))), picture("333.jpg"));

    expect(rowCount()).toBe(3);
    expect(within(row("new/cream/222.jpg")).getByText("new/cream")).toBeInTheDocument();
    expect(within(row("new/cream/222.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument();
    expect(screen.getByText("เพิ่ม 3 รูปจากโฟลเดอร์ “new” แล้ว")).toBeInTheDocument();
    expect(screen.getByText("ข้ามไฟล์ที่ไม่ใช่ JPG, PNG, WEBP 1 ไฟล์")).toBeInTheDocument();
    expect(screen.getByText("new/Thumbs.db")).toBeInTheDocument();
    expect(scrollIntoView).toHaveBeenCalled();
  });

  test("a folder is chosen with its own button", async () => {
    render(<ImageUploader />);
    const input = screen.getByLabelText<HTMLInputElement>("เลือกโฟลเดอร์");
    expect(input.webkitdirectory).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("เลือกรูป").webkitdirectory).toBe(false);

    await userEvent.upload(input, [fileInFolder("new/111.jpg"), fileInFolder("new/cream/222.jpg"), fileInFolder("new/list.xlsx", "")]);
    expect(screen.getByText("เพิ่ม 2 รูปจากโฟลเดอร์ “new” แล้ว")).toBeInTheDocument();
    expect(row("new/cream/222.jpg")).toBeInTheDocument();
  });

  test("names a picture in the folder that is too large, and still says what it skipped", async () => {
    const large = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "222.jpg", { type: "image/jpeg" });
    await listed(folderOf("new", picture("111.jpg"), large, new File(["x"], "Thumbs.db")));
    expect(screen.getByText("ใช้ไม่ได้ 1 ไฟล์ อีก 1 รูปเพิ่มเข้ารายการแล้ว")).toBeInTheDocument();
    expect(screen.getByText('ไฟล์ "new/222.jpg" มีขนาดใหญ่เกิน 5MB')).toBeInTheDocument();
    expect(screen.getByText("ข้ามไฟล์ที่ไม่ใช่ JPG, PNG, WEBP 1 ไฟล์")).toBeInTheDocument();
  });

  test("says when a folder has no picture", async () => {
    render(<ImageUploader />);
    drop(folderOf("papers", new File(["x"], "a.pdf")));
    expect(await screen.findByText("ไม่มีรูปในโฟลเดอร์ “papers”")).toBeInTheDocument();
    expect(rowCount()).toBe(0);
  });

  test("takes nothing from a folder with too many pictures", async () => {
    render(<ImageUploader />);
    drop(folderOf("all", ...Array.from({ length: 1200 }, (_, i) => picture(`${i + 1}.jpg`))));
    expect(await screen.findByText(/^โฟลเดอร์ “all” มี 1,200 รูป รับได้ครั้งละไม่เกิน 500 รูป .* แบ่งเป็นโฟลเดอร์ย่อย แล้ววางทีละโฟลเดอร์$/)).toBeInTheDocument();
    expect(rowCount()).toBe(0);
  });

  test("adds nothing when a folder cannot be read, and keeps the list", async () => {
    await listed(picture("111.jpg"));
    drop({ ...folderOf("gone"), broken: true }, picture("222.jpg"));
    expect(await screen.findByText(/^อ่านโฟลเดอร์ “gone” ไม่ได้ ยังไม่ได้เพิ่มรูปใดเข้ารายการ/)).toBeInTheDocument();
    expect(rowCount()).toBe(1);
    expect(button("นำเข้า 1 รูป")).toBeEnabled();
  });

  test("takes and changes nothing while a folder is being read", async () => {
    await listed(picture("111.jpg"), picture("999.jpg"), picture("1.gif", "image/gif"));
    expect(screen.getByText("ใช้ไม่ได้ 1 ไฟล์ อีก 2 รูปเพิ่มเข้ารายการแล้ว")).toBeInTheDocument();
    const drag = dragOf(folderOf("new"));
    const read = deferred<FileSystemEntry[]>();
    const entry = { isDirectory: true, name: "new", fullPath: "/new", createReader: () => ({ readEntries: (done: FileSystemEntriesCallback) => read.promise.then(done) }) };
    drag.items[0].webkitGetAsEntry = () => entry as unknown as FileSystemEntry;
    fireEvent.drop(document.body, { dataTransfer: drag });

    expect(screen.getByText("กำลังอ่านโฟลเดอร์ “new”…")).toBeInTheDocument();
    expect(screen.queryByText("ใช้ไม่ได้ 1 ไฟล์ อีก 2 รูปเพิ่มเข้ารายการแล้ว")).not.toBeInTheDocument();
    for (const name of [/^นำเข้า 1 รูป/, "ล้างทั้งหมด", /^เอารูปที่ไม่พบรหัสออก/, "เอา 111.jpg ออก"]) {
      expect(button(name)).toBeDisabled();
    }
    expect(idOf("111.jpg")).toBeDisabled();
    expect(screen.getByLabelText("เลือกรูป")).toBeDisabled();
    expect(screen.getByLabelText("เลือกโฟลเดอร์")).toBeDisabled();
    dragOver(picture("222.jpg"));
    expect(screen.getByText("รอให้อ่านโฟลเดอร์เสร็จก่อน")).toBeInTheDocument();
    drop(picture("222.jpg"));
    expect(rowCount()).toBe(2);

    read.resolve([]);
    await waitFor(() => expect(button("นำเข้า 1 รูป")).toBeEnabled());
    expect(screen.getByText("ไม่มีรูปในโฟลเดอร์ “new”")).toBeInTheDocument();
  });
});

describe("ImageUploader: correcting the list", () => {
  test("an edited item id is looked up again", async () => {
    await listed(picture("photo.jpg"));
    await userEvent.type(idOf("photo.jpg"), "111{Enter}");
    await waitFor(() => expect(within(row("photo.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument());
    expect(lookup).toHaveBeenCalledExactlyOnceWith([111]);
  });

  test("a cleared item id is not imported under the old one", async () => {
    await listed(picture("111.jpg"));
    await userEvent.clear(idOf("111.jpg"));
    await userEvent.tab();
    await waitFor(() => expect(within(row("111.jpg")).getByText("ยังไม่มีรหัส")).toBeInTheDocument());
    expect(within(row("111.jpg")).getByText("ใส่รหัสในช่อง แล้วกด Enter")).toBeInTheDocument();
    expect(button("นำเข้า")).toBeDisabled();
  });

  test("leaving an item id as it was asks nothing", async () => {
    await listed(picture("111.jpg"));
    await userEvent.type(idOf("111.jpg"), " {Enter}");
    expect(lookup).toHaveBeenCalledOnce();
  });

  test("an answer for the old id does not count for the corrected one", async () => {
    const slow = deferred<ReturnType<typeof imageTarget>[]>();
    lookup.mockReturnValueOnce(slow.promise);
    render(<ImageUploader />);
    drop(picture("999.jpg"));
    await userEvent.clear(idOf("999.jpg"));
    await userEvent.type(idOf("999.jpg"), "111{Enter}");
    await waitFor(() => expect(within(row("999.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument());

    slow.resolve([]);
    await act(() => slow.promise);
    expect(within(row("999.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument();
  });

  test("a corrected id keeps waiting for its own answer when the one for the old id comes first", async () => {
    const answers = [deferred<ReturnType<typeof imageTarget>[]>(), deferred<ReturnType<typeof imageTarget>[]>()];
    lookup.mockReturnValueOnce(answers[0].promise).mockReturnValueOnce(answers[1].promise);
    render(<ImageUploader />);
    drop(picture("999.jpg"));
    await userEvent.clear(idOf("999.jpg"));
    await userEvent.type(idOf("999.jpg"), "111{Enter}");

    answers[0].resolve([]);
    await act(() => answers[0].promise);
    expect(within(row("999.jpg")).getByText("กำลังตรวจรหัส")).toBeInTheDocument();
    answers[1].resolve([imageTarget({ itemId: 111 })]);
    expect(await within(row("999.jpg")).findByText("พร้อมนำเข้า")).toBeInTheDocument();
  });

  test("a late answer does not bring an imported picture back", async () => {
    const slow = deferred<ReturnType<typeof imageTarget>[]>();
    lookup.mockReturnValueOnce(slow.promise);
    render(<ImageUploader />);
    drop(picture("111.jpg"));
    for (const id of ["222", "111"]) {
      await userEvent.clear(idOf("111.jpg"));
      await userEvent.type(idOf("111.jpg"), `${id}{Enter}`);
    }
    await userEvent.click(await screen.findByRole("button", { name: "นำเข้า 1 รูป" }));
    expect(await within(row("111.jpg")).findByText("นำเข้าแล้ว")).toBeInTheDocument();

    slow.resolve([imageTarget({ itemId: 111 })]);
    await act(() => slow.promise);
    expect(within(row("111.jpg")).getByText("นำเข้าแล้ว")).toBeInTheDocument();
  });

  test("a look-up without an answer keeps the pictures out of the unknown ones, and can be repeated", async () => {
    lookup.mockRejectedValueOnce(new Error("offline"));
    await listed(picture("111.jpg"), picture("222.jpg"), picture("photo.jpg"));

    expect(within(row("111.jpg")).getByText("ตรวจรหัสไม่ได้")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText("ยังไม่รู้ว่ามีรหัสนี้หรือไม่")).toBeInTheDocument();
    expect(screen.getByText(/^ตรวจรหัสไม่ได้ 2 รูป เพราะระบบไม่ตอบ/)).toBeInTheDocument();
    await userEvent.click(button("เอารูปที่ไม่พบรหัสออก (1)"));
    expect(rowCount()).toBe(2);

    await userEvent.click(button("ตรวจอีกครั้ง"));
    expect(await screen.findByRole("button", { name: "นำเข้า 2 รูป" })).toBeEnabled();
    expect(lookup).toHaveBeenLastCalledWith([111, 222]);
    expect(screen.queryByText(/เพราะระบบไม่ตอบ/)).not.toBeInTheDocument();
  });

  test("Enter asks again for one picture that got no answer", async () => {
    lookup.mockRejectedValueOnce(new Error("offline"));
    await listed(picture("111.jpg"));
    await userEvent.type(idOf("111.jpg"), "{Enter}");
    await waitFor(() => expect(within(row("111.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument());
  });

  test("two pictures of one item wait until one is chosen", async () => {
    await listed(picture("111.jpg"), folderOf("old", picture("111.jpg")), picture("222.jpg"));
    expect(screen.getAllByText("รหัสซ้ำ 2 รูป")).toHaveLength(2);
    expect(button("นำเข้า 1 รูป")).toBeEnabled();

    await userEvent.click(within(row("old/111.jpg")).getByRole("button", { name: "ใช้รูปนี้" }));
    expect(screen.queryByLabelText("รหัสสินค้าของ 111.jpg")).not.toBeInTheDocument();
    expect(within(row("old/111.jpg")).getByText("พร้อมนำเข้า")).toBeInTheDocument();
    expect(button("นำเข้า 2 รูป")).toBeEnabled();
  });

  test("a number shows only the pictures counted in it", async () => {
    await listed(picture("111.jpg"), picture("222.jpg"), picture("999.jpg"));
    expect(group("ทั้งหมด", 3)).toHaveAttribute("aria-pressed", "true");
    expect(group("ไม่สำเร็จ", 0)).toBeDisabled();

    await userEvent.click(group("ต้องแก้", 1));
    expect(group("ต้องแก้", 1)).toHaveAttribute("aria-pressed", "true");
    expect(group("ทั้งหมด", 3)).toHaveAttribute("aria-pressed", "false");
    expect(rowCount()).toBe(1);
    await userEvent.clear(idOf("999.jpg"));
    await userEvent.type(idOf("999.jpg"), "333{Enter}");
    expect(await screen.findByText("ไม่มีรูปในสถานะนี้")).toBeInTheDocument();

    await userEvent.click(group("พร้อมนำเข้า", 3));
    expect(rowCount()).toBe(3);
  });

  test("frees the preview of every picture that leaves the page", async () => {
    const { unmount } = await listed(picture("111.jpg"), picture("222.jpg"), picture("333.jpg"), picture("999.jpg"));
    const freed = () => vi.mocked(URL.revokeObjectURL).mock.calls.flat();

    await userEvent.click(button("เอารูปที่ไม่พบรหัสออก (1)"));
    expect(freed()).toEqual(["blob:4"]);
    await userEvent.click(button("เอา 222.jpg ออก"));
    expect(freed()).toEqual(["blob:4", "blob:2"]);
    expect(rowCount()).toBe(2);
    unmount();
    expect(freed()).toEqual(["blob:4", "blob:2", "blob:1", "blob:3"]);
  });

  test("the list and its pictures are back after a visit to another page", async () => {
    // Next.js hides a page that is left instead of removing it
    const page = (mode: "visible" | "hidden") => <Activity mode={mode}><ImageUploader /></Activity>;
    const live = new Set<string>();
    vi.mocked(URL.createObjectURL).mockImplementation(() => {
      const url = `blob:${crypto.randomUUID()}`;
      live.add(url);
      return url;
    });
    vi.mocked(URL.revokeObjectURL).mockImplementation((url) => void live.delete(url));
    const { rerender } = render(page("visible"));
    drop(picture("111.jpg"), picture("222.jpg"));
    expect(await screen.findByRole("button", { name: "นำเข้า 2 รูป" })).toBeEnabled();

    rerender(page("hidden"));
    expect(live.size).toBe(0);

    rerender(page("visible"));
    const shown = ["111.jpg", "222.jpg"].map((name) => within(row(name)).getByAltText(`รูปใหม่ ${name}`).getAttribute("src"));
    expect(new Set(shown)).toEqual(live);
    expect(live.size).toBe(2);
    expect(button("นำเข้า 2 รูป")).toBeEnabled();
  });

  test("taking one picture out keeps the message and the chosen number", async () => {
    await listed(folderOf("new", picture("111.jpg"), picture("222.jpg"), picture("999.jpg")));
    await userEvent.click(group("พร้อมนำเข้า", 2));
    await userEvent.click(button("เอา new/222.jpg ออก"));
    expect(screen.getByText("เพิ่ม 3 รูปจากโฟลเดอร์ “new” แล้ว")).toBeInTheDocument();
    expect(group("พร้อมนำเข้า", 1)).toHaveAttribute("aria-pressed", "true");
    expect(rowCount()).toBe(1);
  });

  test("clearing the list brings the empty page back", async () => {
    await listed(folderOf("new", picture("111.jpg")));
    await userEvent.click(button("ล้างทั้งหมด"));
    expect(screen.getByText(/ใช้รหัสสินค้าเป็นชื่อไฟล์/)).toBeInTheDocument();
    expect(screen.queryByText(/^เพิ่ม 1 รูปจากโฟลเดอร์/)).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:1");
  });
});

describe("ImageUploader: a long list", () => {
  /** This many pictures, each of an item of its own that is in the system: 1001.jpg, 1002.jpg and so on. */
  const many = (count: number) => Array.from({ length: count }, (_, i) => picture(`${1001 + i}.jpg`));
  const pages = () => screen.queryByRole("navigation", { name: "เปลี่ยนหน้า" });
  const goTo = (name: string) => userEvent.click(within(pages()!).getByRole("button", { name }));

  beforeEach(() => {
    lookup.mockImplementation(async (ids) => ids.filter((id) => id !== 999).map((itemId) => imageTarget({ itemId })));
  });

  test("is one page up to 50 pictures", async () => {
    await listed(...many(50));
    expect(rowCount()).toBe(50);
    expect(pages()).not.toBeInTheDocument();
    expect(screen.queryByText("แสดงต่อหน้า:")).not.toBeInTheDocument();
    expect(button("นำเข้า 50 รูป")).toBeEnabled();
  });

  test("shows 50 pictures at a time, and a page is shown from its top", async () => {
    await listed(...many(51));
    expect(rowCount()).toBe(50);
    expect(row("1050.jpg")).toBeInTheDocument();
    expect(screen.getByText("กำลังแสดง 1 - 50 จากทั้งหมด 51 รูป")).toBeInTheDocument();

    scrollIntoView.mockClear();
    await goTo("หน้าถัดไป");
    expect(rowCount()).toBe(1);
    expect(row("1051.jpg")).toBeInTheDocument();
    expect(scrollIntoView.mock.contexts).toEqual([screen.getByRole("region", { name: "รายการรูป" })]);
  });

  test("the import takes every page and says so", async () => {
    await listed(...many(51));
    await userEvent.click(button("นำเข้า 51 รูป (ทุกหน้า)"));
    expect(await screen.findByText("นำเข้าสำเร็จ 51 รูป")).toBeInTheDocument();
    expect(upload).toHaveBeenCalledTimes(51);
  });

  test("the number of pictures on a page can be changed, also back again", async () => {
    await listed(...many(51));
    await goTo("2");
    await userEvent.click(button("100"));
    expect(rowCount()).toBe(51);
    expect(button("นำเข้า 51 รูป")).toBeEnabled();
    await userEvent.click(button("25"));
    expect(rowCount()).toBe(25);
    expect(row("1001.jpg")).toBeInTheDocument();
  });

  test("another number and more pictures start at the first page", async () => {
    await listed(...many(51), picture("999.jpg"));
    await goTo("2");
    await userEvent.click(group("พร้อมนำเข้า", 51));
    expect(row("1001.jpg")).toBeInTheDocument();

    await goTo("2");
    drop(picture("111.jpg"));
    expect(row("1001.jpg")).toBeInTheDocument();
    expect(group("ทั้งหมด", 53)).toHaveAttribute("aria-pressed", "true");
  });

  test("the page before is shown when the last one has become empty", async () => {
    await listed(...many(51));
    await goTo("2");
    await userEvent.click(button("เอา 1051.jpg ออก"));
    expect(rowCount()).toBe(50);
    expect(pages()).not.toBeInTheDocument();
  });

  test("pictures of one item are next to each other among those to correct", async () => {
    await listed(picture("999.jpg"), picture("1001.jpg"), ...many(50).slice(1), folderOf("old", picture("1001.jpg")));
    await userEvent.click(group("ต้องแก้", 3));
    const names = screen.getAllByLabelText(/^รหัสสินค้าของ /).map((input) => input.getAttribute("aria-label"));
    expect(names).toEqual(["1001.jpg", "old/1001.jpg", "999.jpg"].map((name) => `รหัสสินค้าของ ${name}`));
  });
});

describe("ImageUploader: importing", () => {
  test("waits until every id is checked, as one more picture may turn out to be for the same item", async () => {
    await listed(picture("111.jpg"));
    const answer = deferred<ReturnType<typeof imageTarget>[]>();
    lookup.mockReturnValueOnce(answer.promise);
    drop(folderOf("more", picture("111.jpg")));
    expect(await screen.findByText("กำลังตรวจรหัส 1 รูป")).toBeInTheDocument();
    expect(button("นำเข้า 1 รูป")).toBeDisabled();

    answer.resolve([imageTarget({ itemId: 111 })]);
    expect(await screen.findAllByText("รหัสซ้ำ 2 รูป")).toHaveLength(2);
    expect(button("นำเข้า")).toBeDisabled();
  });

  test("imports only the matched pictures, and they stay until they are cleared", async () => {
    await listed(picture("111.jpg"), picture("999.jpg"));
    await userEvent.click(button("นำเข้า 1 รูป"));

    expect(await screen.findByText("นำเข้าสำเร็จ 1 รูป")).toBeInTheDocument();
    expect(sentFiles()).toEqual(["111.jpg"]);
    expect(upload.mock.calls[0][0].get("itemId")).toBe("111");
    expect(within(row("111.jpg")).getByText("นำเข้าแล้ว")).toBeInTheDocument();
    expect(idOf("111.jpg")).toBeDisabled();
    expect(button("เอา 111.jpg ออก")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /^นำเข้า( |$)/ })).not.toBeInTheDocument();

    await userEvent.click(button("ล้างที่สำเร็จ (1)"));
    expect(rowCount()).toBe(1);
    expect(screen.queryByText("นำเข้าสำเร็จ 1 รูป")).not.toBeInTheDocument();
    expect(button("นำเข้า")).toBeDisabled();
  });

  test("says that an imported picture waits behind the one from the feed", async () => {
    lookup.mockResolvedValue([imageTarget({ itemId: 111, feedImageUrl: "https://cf/feed" })]);
    await listed(picture("111.jpg"));
    await userEvent.click(button("นำเข้า 1 รูป"));
    expect(await screen.findByText("เก็บไว้แล้ว เว็บจะยังแสดงรูปจาก feed")).toBeInTheDocument();
  });

  test("shows how far it is, and takes and changes nothing meanwhile", async () => {
    const answers = [deferred<Answer>(), deferred<Answer>()];
    upload.mockReturnValueOnce(answers[0].promise).mockReturnValueOnce(answers[1].promise);
    await listed(folderOf("new", picture("999.jpg")), picture("111.jpg"), picture("222.jpg"));
    await userEvent.click(button("เอารูปที่ไม่พบรหัสออก (1)"));
    await userEvent.click(group("พร้อมนำเข้า", 2));
    await userEvent.click(button("นำเข้า 2 รูป"));
    expect(screen.queryByText("เพิ่ม 3 รูปจากโฟลเดอร์ “new” แล้ว")).not.toBeInTheDocument();
    expect(group("ทั้งหมด", 2)).toHaveAttribute("aria-pressed", "true");

    const progress = () => within(screen.getByRole("region", { name: "รายการรูป" })).getByRole("status");
    expect(progress()).toHaveTextContent("กำลังนำเข้ารูปที่ 1 จาก 20%");
    expect(button("กำลังนำเข้า…")).toBeDisabled();
    expect(button("ล้างทั้งหมด")).toBeDisabled();
    expect(within(row("111.jpg")).getByText("กำลังนำเข้า")).toBeInTheDocument();
    expect(within(row("222.jpg")).getByText("รอนำเข้า")).toBeInTheDocument();
    expect(idOf("222.jpg")).toBeDisabled();
    dragOver(picture("333.jpg"));
    expect(screen.getByText("รอให้นำเข้าเสร็จก่อน")).toBeInTheDocument();
    drop(picture("333.jpg"));
    expect(rowCount()).toBe(2);

    answers[0].resolve({ ok: true, target: imageTarget({ itemId: 111 }) });
    await waitFor(() => expect(progress()).toHaveTextContent("กำลังนำเข้ารูปที่ 2 จาก 250%"));
    expect(screen.queryByRole("button", { name: /^ล้างที่สำเร็จ/ })).not.toBeInTheDocument();
    answers[1].resolve({ ok: true, target: imageTarget({ itemId: 222 }) });
    expect(await screen.findByText("นำเข้าสำเร็จ 2 รูป")).toBeInTheDocument();
    drop(picture("1.gif", "image/gif"));
    expect(screen.getByText("นำเข้าสำเร็จ 2 รูป")).toBeInTheDocument();
    drop(picture("333.jpg"));
    expect(rowCount()).toBe(3);
    expect(screen.queryByText("นำเข้าสำเร็จ 2 รูป")).not.toBeInTheDocument();
  });

  test("stops after the picture being sent and can go on with the rest", async () => {
    const first = deferred<Answer>();
    upload.mockReturnValueOnce(first.promise);
    await listed(picture("111.jpg"), picture("222.jpg"), picture("333.jpg"));
    await userEvent.click(button("นำเข้า 3 รูป"));
    await userEvent.click(button("หยุด"));
    expect(screen.getByText("กำลังหยุด รอรูปนี้เสร็จก่อน")).toBeInTheDocument();
    expect(button("หยุด")).toBeDisabled();

    first.resolve({ ok: true, target: imageTarget({ itemId: 111 }) });
    expect(await screen.findByText("หยุดไว้ เหลือ 2 รูป")).toBeInTheDocument();
    expect(sentFiles()).toEqual(["111.jpg"]);

    await userEvent.click(button("นำเข้าต่อ 2 รูป"));
    expect(await screen.findByText("นำเข้าสำเร็จ 2 รูป")).toBeInTheDocument();
    expect(sentFiles()).toEqual(["111.jpg", "222.jpg", "333.jpg"]);
  });

  test("a refused picture says why, the others go on, and it can be tried again", async () => {
    upload.mockResolvedValueOnce({ ok: false, message: "บันทึกรูปไม่สำเร็จ" }).mockRejectedValueOnce(new Error("offline"));
    await listed(picture("111.jpg"), picture("222.jpg"), picture("333.jpg"));
    await userEvent.click(button("นำเข้า 3 รูป"));

    expect(await screen.findByText("ไม่สำเร็จ 2 รูป")).toBeInTheDocument();
    expect(screen.getByText("นำเข้าสำเร็จ 1 รูป")).toBeInTheDocument();
    expect(within(row("111.jpg")).getByText("บันทึกรูปไม่สำเร็จ")).toBeInTheDocument();
    expect(within(row("222.jpg")).getByText("นำเข้าไม่สำเร็จ ลองใหม่อีกครั้ง")).toBeInTheDocument();

    expect(within(row("111.jpg")).getByText("ไม่สำเร็จ")).toBeInTheDocument();

    await userEvent.click(group("ไม่สำเร็จ", 2));
    expect(rowCount()).toBe(2);
    await userEvent.click(group("นำเข้าแล้ว", 1));
    expect(rowCount()).toBe(1);
    expect(row("333.jpg")).toBeInTheDocument();

    await userEvent.click(button("ลองใหม่ 2 รูป"));
    expect(await screen.findByText("นำเข้าสำเร็จ 2 รูป")).toBeInTheDocument();
    expect(screen.queryByText("ไม่สำเร็จ 2 รูป")).not.toBeInTheDocument();
    expect(sentFiles()).toEqual(["111.jpg", "222.jpg", "333.jpg", "111.jpg", "222.jpg"]);
  });

  test("tries a refused picture again together with one added since", async () => {
    upload.mockResolvedValueOnce({ ok: false, message: "บันทึกรูปไม่สำเร็จ" });
    await listed(picture("111.jpg"));
    await userEvent.click(button("นำเข้า 1 รูป"));
    await screen.findByText("ไม่สำเร็จ 1 รูป");
    drop(picture("222.jpg"));

    await userEvent.click(await screen.findByRole("button", { name: "นำเข้า 2 รูป" }));
    expect(await screen.findByText("นำเข้าสำเร็จ 2 รูป")).toBeInTheDocument();
    expect(sentFiles()).toEqual(["111.jpg", "111.jpg", "222.jpg"]);
  });
});
