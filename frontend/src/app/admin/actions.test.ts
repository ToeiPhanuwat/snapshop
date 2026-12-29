// @vitest-environment node
import { refresh } from "next/cache";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  addKeyword,
  confirmImageReview,
  confirmItemReview,
  confirmRuleGroup,
  checkFeed,
  deleteFeed,
  getImageTargets,
  importFile,
  loadFeed,
  markDiscontinued,
  moveProduct,
  resolveReview,
  previewImport,
  reactivate,
  uploadProductImage,
} from "@/lib/api/admin";
import type { Result } from "@/lib/api/http";
import { adminProduct, importPreview, importResult, imageTarget } from "@/test/fixtures";
import {
  addKeywordAction,
  confirmImageReviewAction,
  confirmItemReviewAction,
  confirmRuleGroupAction,
  checkFeedAction,
  deleteFeedAction,
  importAction,
  loadFeedAction,
  lookupImageTargetsAction,
  moveAction,
  resolveAction,
  saleAction,
  previewImportAction,
  uploadImageAction,
} from "./actions";

vi.mock("@/lib/api/admin", () => ({
  addKeyword: vi.fn(),
  confirmImageReview: vi.fn(),
  confirmItemReview: vi.fn(),
  confirmRuleGroup: vi.fn(),
  checkFeed: vi.fn(),
  deleteFeed: vi.fn(),
  getImageTargets: vi.fn(),
  importFile: vi.fn(),
  loadFeed: vi.fn(),
  markDiscontinued: vi.fn(),
  moveProduct: vi.fn(),
  resolveReview: vi.fn(),
  previewImport: vi.fn(),
  reactivate: vi.fn(),
  uploadProductImage: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const okResult = <T>(data: T): Result<T> => ({ ok: true, data });
const failed = (status: number, problem: { detail?: string; errors?: string[] } = {}): Result<never> => ({
  ok: false,
  status,
  problem,
});

function form(fields: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

const csv = new File(["รหัสสินค้า\n1"], "drpong.csv", { type: "text/csv" });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("importAction", () => {
  test("asks for a file and calls nothing when none was chosen", async () => {
    expect(await importAction(null, form({}))).toEqual({ ok: false, message: "กรุณาเลือกไฟล์ CSV" });
    expect(await importAction(null, form({ file: new File([], "empty.csv") }))).toEqual({
      ok: false,
      message: "กรุณาเลือกไฟล์ CSV",
    });
    expect(await importAction(null, form({ file: "not a file" }))).toEqual({ ok: false, message: "กรุณาเลือกไฟล์ CSV" });
    expect(importFile).not.toHaveBeenCalled();
  });

  test("imports the file, reloads the page data and returns the counts", async () => {
    const result = importResult();
    vi.mocked(importFile).mockResolvedValue(okResult(result));

    expect(await importAction(null, form({ file: csv, category: "DRPONG" }))).toEqual({ ok: true, message: "นำเข้าสำเร็จ", result });
    expect(vi.mocked(importFile).mock.calls[0][0].name).toBe("drpong.csv");
    expect(vi.mocked(importFile).mock.calls[0][1]).toBe("DRPONG");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("passes on why the backend rejected the file, without reloading", async () => {
    vi.mocked(importFile).mockResolvedValue(failed(400, { detail: "ไฟล์มีแถวผิด", errors: ["แถว 3: ไม่มีราคา"] }));

    expect(await importAction(null, form({ file: csv, category: "DRPONG" }))).toEqual({
      ok: false,
      message: "ไฟล์มีแถวผิด",
      errors: ["แถว 3: ไม่มีราคา"],
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  test("names the status when the backend gives no reason", async () => {
    vi.mocked(importFile).mockResolvedValue(failed(500));
    expect(await importAction(null, form({ file: csv, category: "DRPONG" }))).toEqual({
      ok: false,
      message: "เกิดข้อผิดพลาด (500)",
      errors: undefined,
    });
  });
});

describe("the keyword of a file", () => {
  test("is needed for both the preview and the import", async () => {
    const answer = { ok: false, message: "กรุณาเลือกคำค้นของไฟล์" };
    expect(await importAction(null, form({ file: csv }))).toEqual(answer);
    expect(await previewImportAction(null, form({ file: csv, category: "" }))).toEqual(answer);
    expect(await previewImportAction(null, form({ file: csv, category: csv }))).toEqual(answer);
    expect(importFile).not.toHaveBeenCalled();
    expect(previewImport).not.toHaveBeenCalled();
  });
});

describe("addKeywordAction", () => {
  const keyword = { code: "EUCERIN", name: " Eucerin ", categoryCode: "BEAUTY" };

  test("adds the keyword and reloads the page data", async () => {
    vi.mocked(addKeyword).mockResolvedValue(okResult({ code: "EUCERIN", name: "Eucerin" }));
    expect(await addKeywordAction(null, form(keyword))).toEqual({ ok: true, message: "เพิ่ม Eucerin แล้ว" });
    expect(addKeyword).toHaveBeenCalledWith(keyword);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("passes on why it was refused", async () => {
    vi.mocked(addKeyword).mockResolvedValue(failed(409, { detail: "มีคำค้นรหัส EUCERIN แล้ว" }));
    expect(await addKeywordAction(null, form(keyword))).toMatchObject({ ok: false, message: "มีคำค้นรหัส EUCERIN แล้ว" });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("item actions", () => {
  test("resolveAction marks the item reviewed", async () => {
    vi.mocked(resolveReview).mockResolvedValue(okResult(undefined as never));
    expect(await resolveAction(null, form({ itemId: "1001" }))).toEqual({ ok: true, message: "ตรวจแล้ว" });
    expect(resolveReview).toHaveBeenCalledWith(1001);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["REVIEW", 'สถานะเป็น "รอตรวจ"'],
    ["PRICE_PENDING", 'สถานะเป็น "รอราคาจากฟีด"'],
    ["NOT_IN_LATEST", "ไม่อยู่ในไฟล์นำเข้ารอบล่าสุด จะขึ้นเมื่อพบในไฟล์รอบถัดไป"],
  ] as const)("saleAction warns that an item put back with status %s is not on the site", async (status, reason) => {
    vi.mocked(reactivate).mockResolvedValue(okResult(adminProduct({ status, onUserSite: false })));
    expect(await saleAction(null, form({ itemId: "1001", onSale: "true" }))).toEqual({
      ok: true,
      warning: true,
      message: `เปิดสวิตช์แล้ว แต่ยังไม่ขึ้นเว็บ เพราะ${reason}`,
    });
  });

  test("saleAction puts the item back on sale and says at what price", async () => {
    vi.mocked(reactivate).mockResolvedValue(okResult(adminProduct({ price: 120 })));
    expect(await saleAction(null, form({ itemId: "1001", onSale: "true" }))).toEqual({
      ok: true,
      message: "เปิดขายแล้ว แสดงบนเว็บด้วยราคาเดิม ฿120.00",
    });
    expect(reactivate).toHaveBeenCalledWith(1001);
    expect(markDiscontinued).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("saleAction marks the item discontinued", async () => {
    vi.mocked(markDiscontinued).mockResolvedValue(okResult(undefined));
    expect(await saleAction(null, form({ itemId: "1001", onSale: "false" }))).toEqual({ ok: true, message: "บันทึกว่าเลิกขายแล้ว" });
    expect(markDiscontinued).toHaveBeenCalledWith(1001);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["resolveAction", resolveAction, resolveReview],
    ["saleAction", saleAction, markDiscontinued],
  ] as const)("%s passes on the backend's reason and does not reload", async (_, action, api) => {
    vi.mocked(api).mockResolvedValue(failed(409, { detail: "สถานะไม่ใช่ REVIEW" }));
    expect(await action(null, form({ itemId: "1001" }))).toEqual({
      ok: false,
      message: "สถานะไม่ใช่ REVIEW",
      errors: undefined,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  test.each(["0", "-1", "abc", "1.5", "", "9007199254740993"])("refuses the item id %j", async (itemId) => {
    await expect(resolveAction(null, form({ itemId }))).rejects.toThrow("itemId ไม่ถูกต้อง");
    await expect(saleAction(null, form({ itemId }))).rejects.toThrow("itemId ไม่ถูกต้อง");
    await expect(moveAction(null, form({ itemId, productTypeCode: "PT000001" }))).rejects.toThrow("itemId ไม่ถูกต้อง");
    expect(resolveReview).not.toHaveBeenCalled();
    expect(markDiscontinued).not.toHaveBeenCalled();
    expect(moveProduct).not.toHaveBeenCalled();
  });

  test("refuses a form without an item id", async () => {
    await expect(resolveAction(null, form({}))).rejects.toThrow("itemId ไม่ถูกต้อง");
  });
});

describe("moveAction", () => {
  test("moves the item to the group code, trimmed and upper-cased", async () => {
    vi.mocked(moveProduct).mockResolvedValue(okResult(undefined as never));
    expect(await moveAction(null, form({ itemId: "1001", productTypeCode: "  pt000002 " }))).toEqual({
      ok: true,
      message: "ย้ายไป PT000002 แล้ว",
    });
    expect(moveProduct).toHaveBeenCalledWith(1001, "PT000002");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test.each<Record<string, string>>([{ productTypeCode: "   " }, {}])("asks for a group code when none was typed (%j)", async (fields) => {
    expect(await moveAction(null, form({ itemId: "1001", ...fields }))).toEqual({
      ok: false,
      message: "กรุณาใส่รหัสกลุ่ม เช่น PT000001",
    });
    expect(moveProduct).not.toHaveBeenCalled();
  });

  test("passes on why the move was refused", async () => {
    vi.mocked(moveProduct).mockResolvedValue(failed(404, { detail: "ไม่พบกลุ่ม PT999999" }));
    expect(await moveAction(null, form({ itemId: "1001", productTypeCode: "PT999999" }))).toMatchObject({
      ok: false,
      message: "ไม่พบกลุ่ม PT999999",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("confirmImageReviewAction", () => {
  const ticked = (...itemIds: string[]) => {
    const data = form({ pictureItemId: "1", version: "3" });
    itemIds.forEach((id) => {
      data.append("itemIds", id);
      data.append("recordedImageUrls", id === "4" ? "/product-images/9?v=1" : "");
    });
    return data;
  };

  test("lets the ticked items use the picture, with the one each had on the page, and says how many", async () => {
    vi.mocked(confirmImageReview).mockResolvedValue(okResult(undefined));
    expect(await confirmImageReviewAction(null, ticked("2", "4"))).toEqual({ ok: true, message: "ใช้รูปนี้กับ 2 รายการแล้ว" });
    expect(confirmImageReview).toHaveBeenCalledWith({
      pictureItemId: 1,
      version: 3,
      items: [
        { itemId: 2, recordedImageUrl: null },
        { itemId: 4, recordedImageUrl: "/product-images/9?v=1" },
      ],
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("shows why it was refused", async () => {
    vi.mocked(confirmImageReview).mockResolvedValue(failed(409, { detail: "ไม่พบไฟล์ของรูปนี้" }));
    expect(await confirmImageReviewAction(null, ticked("2"))).toMatchObject({ ok: false, message: "ไม่พบไฟล์ของรูปนี้" });
    expect(refresh).not.toHaveBeenCalled();
  });

  test("asks for an item when none is ticked", async () => {
    expect(await confirmImageReviewAction(null, ticked())).toEqual({ ok: false, message: "กรุณาเลือกรายการที่จะใช้รูปนี้" });
    expect(confirmImageReview).not.toHaveBeenCalled();
  });

  test.each(["", "x", "-2", "1.5"])("sends nothing when an item id is %j", async (id) => {
    await expect(confirmImageReviewAction(null, ticked("2", id))).rejects.toThrow();
    expect(confirmImageReview).not.toHaveBeenCalled();
  });
});

describe("confirmItemReviewAction", () => {
  const confirmed = (fields: Partial<Parameters<typeof adminProduct>[0]> = {}) =>
    vi.mocked(confirmItemReview).mockResolvedValue(okResult(adminProduct({ productTypeCode: "PT000002", ...fields })));

  test.each([
    ["PT000002", "ยืนยันกลุ่มแล้ว ขึ้นเว็บแล้ว"],
    ["PT000001", "ย้ายไป PT000002 แล้ว ขึ้นเว็บแล้ว"],
  ])("puts an item the system had in %s in the group chosen", async (from, message) => {
    confirmed();
    expect(await confirmItemReviewAction(null, form({ itemId: "57", from, productTypeCode: " pt000002 " }))).toEqual({ ok: true, message });
    expect(confirmItemReview).toHaveBeenCalledWith(57, "PT000002");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("says when the item still has to wait for a price", async () => {
    confirmed({ status: "PRICE_PENDING", onUserSite: false });
    expect(await confirmItemReviewAction(null, form({ itemId: "57", from: "PT000002", productTypeCode: "PT000002" }))).toEqual({
      ok: true,
      warning: true,
      message: "ยืนยันกลุ่มแล้ว จะขึ้นเว็บเมื่อได้ราคาจากฟีด",
    });
  });

  test("asks for a group code when none was typed", async () => {
    expect(await confirmItemReviewAction(null, form({ itemId: "57", from: "PT000001", productTypeCode: "  " }))).toEqual({
      ok: false,
      message: "กรุณาใส่รหัสกลุ่ม เช่น PT000001",
    });
    expect(confirmItemReview).not.toHaveBeenCalled();
  });

  test("passes on why it was refused, and keeps the card as it is", async () => {
    vi.mocked(confirmItemReview).mockResolvedValue(failed(404, { detail: "ไม่พบกลุ่ม PT999999" }));
    expect(await confirmItemReviewAction(null, form({ itemId: "57", from: "PT000001", productTypeCode: "PT999999" }))).toMatchObject({
      ok: false,
      message: "ไม่พบกลุ่ม PT999999",
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("previewImportAction", () => {
  const csv = new File(["x"], "drpong.csv", { type: "text/csv" });

  test("returns what the import would change without reloading the page", async () => {
    vi.mocked(previewImport).mockResolvedValue(okResult(importPreview({ rowCount: 5 })));
    const data = new FormData();
    data.set("file", csv);
    data.set("category", "DRPONG");
    expect(await previewImportAction(null, data)).toEqual({ ok: true, message: "", preview: importPreview({ rowCount: 5 }) });
    expect(vi.mocked(previewImport).mock.calls[0][0].name).toBe("drpong.csv");
    expect(vi.mocked(previewImport).mock.calls[0][1]).toBe("DRPONG");
    expect(refresh).not.toHaveBeenCalled();
  });

  test("passes on the file's row errors", async () => {
    vi.mocked(previewImport).mockResolvedValue(failed(400, { detail: "ไฟล์ผิด", errors: ["แถว 2"] }));
    const data = new FormData();
    data.set("file", csv);
    data.set("category", "DRPONG");
    expect(await previewImportAction(null, data)).toEqual({ ok: false, message: "ไฟล์ผิด", errors: ["แถว 2"] });
  });

  test("asks for a file when none was chosen", async () => {
    expect(await previewImportAction(null, new FormData())).toEqual({ ok: false, message: "กรุณาเลือกไฟล์ CSV" });
    expect(previewImport).not.toHaveBeenCalled();
  });
});

describe("feed actions", () => {
  test.each([
    ["loadFeedAction", loadFeedAction, loadFeed, "เริ่มโหลดไฟล์ feed แล้ว"],
    ["checkFeedAction", checkFeedAction, checkFeed, "เริ่มเช็คข้อมูลแล้ว ผลจะขึ้นด้านล่างเมื่อเสร็จ"],
    ["deleteFeedAction", deleteFeedAction, deleteFeed, "ลบไฟล์ feed แล้ว"],
  ] as const)("%s reloads the page data", async (_, action, api, message) => {
    vi.mocked(api).mockResolvedValue(okResult(undefined));
    expect(await action()).toEqual({ ok: true, message });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["loadFeedAction", loadFeedAction, loadFeed],
    ["checkFeedAction", checkFeedAction, checkFeed],
    ["deleteFeedAction", deleteFeedAction, deleteFeed],
  ] as const)("%s passes on why it was refused and shows the state that refused it", async (_, action, api) => {
    vi.mocked(api).mockResolvedValue(failed(409, { detail: "มีงานรันอยู่" }));
    expect(await action()).toEqual({ ok: false, message: "มีงานรันอยู่", errors: undefined });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("confirmRuleGroupAction", () => {
  test("sends the rule group and every ticked name group", async () => {
    vi.mocked(confirmRuleGroup).mockResolvedValue(okResult(undefined));
    const data = form({ code: "PT000003" });
    data.append("merge", "PT000011");
    data.append("merge", "PT000012");

    expect(await confirmRuleGroupAction(null, data)).toEqual({ ok: true, message: "ยืนยันแล้ว รวม 2 กลุ่ม" });
    expect(confirmRuleGroup).toHaveBeenCalledWith("PT000003", ["PT000011", "PT000012"]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("a single name group is not called a merge", async () => {
    vi.mocked(confirmRuleGroup).mockResolvedValue(okResult(undefined));
    const state = await confirmRuleGroupAction(null, form({ code: "PT000003", merge: "PT000011" }));
    expect(state?.message).toBe("ยืนยันแล้ว");
    expect(confirmRuleGroup).toHaveBeenCalledWith("PT000003", ["PT000011"]);
  });

  test("nothing ticked still confirms the rule group", async () => {
    vi.mocked(confirmRuleGroup).mockResolvedValue(okResult(undefined));
    await confirmRuleGroupAction(null, form({ code: "PT000003" }));
    expect(confirmRuleGroup).toHaveBeenCalledWith("PT000003", []);
  });

  test("a refusal is shown, not thrown", async () => {
    vi.mocked(confirmRuleGroup).mockResolvedValue(failed(409, { detail: "กลุ่ม PT000011 รวมเข้ากลุ่มตามกฎอื่นแล้ว" }));
    expect(await confirmRuleGroupAction(null, form({ code: "PT000003" }))).toEqual({
      ok: false,
      message: "กลุ่ม PT000011 รวมเข้ากลุ่มตามกฎอื่นแล้ว",
      errors: undefined,
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  test("a form without the rule group code is a bug", async () => {
    await expect(confirmRuleGroupAction(null, form({}))).rejects.toThrow("ไม่มีรหัสกลุ่มตามกฎ");
    expect(confirmRuleGroup).not.toHaveBeenCalled();
  });
});

describe("image actions", () => {
  const picture = new File([new Uint8Array([0xff, 0xd8, 0xff])], "23456789012.jpg", { type: "image/jpeg" });

  test("looks up each real item id once and drops what is not an item id", async () => {
    vi.mocked(getImageTargets).mockResolvedValue([imageTarget()]);

    expect(await lookupImageTargetsAction([7, 7, 0, -1, 1.5, Number.MAX_VALUE, 8])).toEqual([imageTarget()]);
    expect(getImageTargets).toHaveBeenCalledWith([7, 8]);
  });

  test("asks the backend in batches of 100 so a large drop still fits in one request each", async () => {
    vi.mocked(getImageTargets).mockImplementation(async (ids) => ids.map((itemId) => imageTarget({ itemId })));
    const ids = Array.from({ length: 450 }, (_, i) => i + 1);

    const targets = await lookupImageTargetsAction(ids);

    expect(vi.mocked(getImageTargets).mock.calls.map(([batch]) => batch.length)).toEqual([100, 100, 100, 100, 50]);
    expect(targets.map((t) => t.itemId)).toEqual(ids);
  });

  test("asks nothing when no id is left", async () => {
    expect(await lookupImageTargetsAction([0, -3])).toEqual([]);
    expect(getImageTargets).not.toHaveBeenCalled();
  });

  test("uploads the picture for the item, reloads the page data and returns the item's pictures", async () => {
    const target = imageTarget({ uploadedImageUrl: "/product-images/23456789012?v=2" });
    vi.mocked(uploadProductImage).mockResolvedValue(okResult(target));

    expect(await uploadImageAction(form({ itemId: "23456789012", file: picture }))).toEqual({ ok: true, target });
    expect(vi.mocked(uploadProductImage).mock.calls[0][0]).toBe(23456789012);
    expect(vi.mocked(uploadProductImage).mock.calls[0][1].name).toBe("23456789012.jpg");
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test("passes on why the backend refused the picture", async () => {
    vi.mocked(uploadProductImage).mockResolvedValue(failed(404, { detail: "ไม่พบรหัสสินค้า 1 ในระบบ" }));
    expect(await uploadImageAction(form({ itemId: "1", file: picture }))).toEqual({
      ok: false,
      message: "ไม่พบรหัสสินค้า 1 ในระบบ",
    });
    vi.mocked(uploadProductImage).mockResolvedValue(failed(500));
    expect(await uploadImageAction(form({ itemId: "1", file: picture }))).toEqual({
      ok: false,
      message: "นำเข้าไม่สำเร็จ (500)",
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  test("sends nothing without a picture or with an item id that is not one", async () => {
    expect(await uploadImageAction(form({ itemId: "1" }))).toEqual({ ok: false, message: "ไม่มีไฟล์รูป" });
    await expect(uploadImageAction(form({ itemId: "abc", file: picture }))).rejects.toThrow("itemId ไม่ถูกต้อง");
    expect(uploadProductImage).not.toHaveBeenCalled();
  });
});
