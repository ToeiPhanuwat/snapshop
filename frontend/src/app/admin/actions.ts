"use server";

import { refresh } from "next/cache";
import {
  addKeyword,
  checkFeed,
  confirmImageReview,
  confirmItemReview,
  confirmRuleGroup,
  deleteFeed,
  getImageTargets,
  importFile,
  loadFeed,
  markDiscontinued,
  moveProduct,
  previewImport,
  reactivate,
  resolveReview,
  uploadProductImage,
} from "@/lib/api/admin";
import type { Result } from "@/lib/api/http";
import { formatPrice, STATUS_LABEL } from "@/lib/format";
import type { AdminProduct, ImportPreview, ImportResult, ProductImageTarget } from "@/types/api";

/** What an admin form shows after its action ran. */
export type ActionState = {
  ok: boolean;
  message: string;
  /** Done, but not with the effect the admin may expect. */
  warning?: boolean;
  errors?: string[];
  result?: ImportResult;
  preview?: ImportPreview;
} | null;

function failure(result: Extract<Result<unknown>, { ok: false }>): ActionState {
  return { ok: false, message: result.problem.detail ?? `เกิดข้อผิดพลาด (${result.status})`, errors: result.problem.errors };
}

/** A whole number above 0 that the page itself put in the form. */
function numberOf(field: string, value: FormDataEntryValue | null): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error(`${field} ไม่ถูกต้อง`);
  }
  return number;
}

function itemIdOf(formData: FormData): number {
  return numberOf("itemId", formData.get("itemId"));
}

function textOf(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

/** The code of the group an item goes to, as typed or chosen. */
function groupCodeOf(formData: FormData): string {
  return textOf(formData, "productTypeCode").trim().toUpperCase();
}

const NO_GROUP_CODE: ActionState = { ok: false, message: "กรุณาใส่รหัสกลุ่ม เช่น PT000001" };

/** The file to import and the search keyword it belongs to, or what is still missing. */
function uploadOf(formData: FormData): { file: File; category: string } | { missing: ActionState } {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { missing: { ok: false, message: "กรุณาเลือกไฟล์ CSV" } };
  }
  const category = textOf(formData, "category");
  return category ? { file, category } : { missing: { ok: false, message: "กรุณาเลือกคำค้นของไฟล์" } };
}

/** What importing the file would change; nothing is written. */
export async function previewImportAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const upload = uploadOf(formData);
  if ("missing" in upload) {
    return upload.missing;
  }
  const result = await previewImport(upload.file, upload.category);
  return result.ok ? { ok: true, message: "", preview: result.data } : failure(result);
}

export async function importAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const upload = uploadOf(formData);
  if ("missing" in upload) {
    return upload.missing;
  }
  const result = await importFile(upload.file, upload.category);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: "นำเข้าสำเร็จ", result: result.data };
}

export async function addKeywordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const result = await addKeyword({
    code: textOf(formData, "code"),
    name: textOf(formData, "name"),
    categoryCode: textOf(formData, "categoryCode"),
  });
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: `เพิ่ม ${result.data.name} แล้ว` };
}

export async function resolveAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const result = await resolveReview(itemIdOf(formData));
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: "ตรวจแล้ว" };
}

export async function moveAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const code = groupCodeOf(formData);
  if (!code) {
    return NO_GROUP_CODE;
  }
  const result = await moveProduct(itemIdOf(formData), code);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: `ย้ายไป ${code} แล้ว` };
}

/** What putting an item back on sale led to: an item on sale is not always on the user site. */
function reactivated({ status, onUserSite, price }: AdminProduct): ActionState {
  if (onUserSite) {
    return { ok: true, message: `เปิดขายแล้ว แสดงบนเว็บด้วยราคาเดิม ${formatPrice(price)}` };
  }
  const reason =
    status === "NOT_IN_LATEST"
      ? "ไม่อยู่ในไฟล์นำเข้ารอบล่าสุด จะขึ้นเมื่อพบในไฟล์รอบถัดไป"
      : `สถานะเป็น "${STATUS_LABEL[status]}"`;
  return { ok: true, warning: true, message: `เปิดสวิตช์แล้ว แต่ยังไม่ขึ้นเว็บ เพราะ${reason}` };
}

/** Puts an item on sale (`onSale` = "true") or takes it off. */
export async function saleAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const itemId = itemIdOf(formData);
  const onSale = textOf(formData, "onSale") === "true";
  const result = await (onSale ? reactivate(itemId) : markDiscontinued(itemId));
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return result.data ? reactivated(result.data) : { ok: true, message: "บันทึกว่าเลิกขายแล้ว" };
}

/** Confirms one rule group: the ticked name groups ("merge") join it, and all its items pass review. */
export async function confirmRuleGroupAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "");
  if (!code) {
    throw new Error("ไม่มีรหัสกลุ่มตามกฎ");
  }
  const merge = formData.getAll("merge").map(String);
  const result = await confirmRuleGroup(code, merge);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: merge.length > 1 ? `ยืนยันแล้ว รวม ${merge.length} กลุ่ม` : "ยืนยันแล้ว" };
}

/** Puts an item in the group chosen for it and passes its review. `from` is the group the system had chosen. */
export async function confirmItemReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const itemId = itemIdOf(formData);
  const code = groupCodeOf(formData);
  if (!code) {
    return NO_GROUP_CODE;
  }
  const result = await confirmItemReview(itemId, code);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  const done = code === textOf(formData, "from") ? "ยืนยันกลุ่มแล้ว" : `ย้ายไป ${code} แล้ว`;
  return result.data.onUserSite
    ? { ok: true, message: `${done} ขึ้นเว็บแล้ว` }
    : { ok: true, warning: true, message: `${done} จะขึ้นเว็บเมื่อได้ราคาจากฟีด` };
}

/** Lets the ticked items use the uploaded picture of another one. The form names each item with the picture it had. */
export async function confirmImageReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const recorded = formData.getAll("recordedImageUrls");
  const items = formData
    .getAll("itemIds")
    .map((id, i) => ({ itemId: numberOf("itemIds", id), recordedImageUrl: String(recorded[i] ?? "") || null }));
  if (items.length === 0) {
    return { ok: false, message: "กรุณาเลือกรายการที่จะใช้รูปนี้" };
  }
  const result = await confirmImageReview({
    pictureItemId: numberOf("pictureItemId", formData.get("pictureItemId")),
    version: numberOf("version", formData.get("version")),
    items,
  });
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: `ใช้รูปนี้กับ ${items.length.toLocaleString("th-TH")} รายการแล้ว` };
}

/** Reloads the page also after a refusal: it was refused because the state is no longer the one on the page. */
async function feedJob(start: () => Promise<Result<void>>, started: string): Promise<ActionState> {
  const result = await start();
  refresh();
  return result.ok ? { ok: true, message: started } : failure(result);
}

export async function loadFeedAction(): Promise<ActionState> {
  return feedJob(loadFeed, "เริ่มโหลดไฟล์ feed แล้ว");
}

export async function checkFeedAction(): Promise<ActionState> {
  return feedJob(checkFeed, "เริ่มเช็คข้อมูลแล้ว ผลจะขึ้นด้านล่างเมื่อเสร็จ");
}

export async function deleteFeedAction(): Promise<ActionState> {
  return feedJob(deleteFeed, "ลบไฟล์ feed แล้ว");
}

/** Ids per backend call: keeps the query string far below the server's header limit and the backend's own cap. */
const LOOKUP_CHUNK = 100;

/** Looks up the item ids read from picture file names; ids that are not item ids are dropped here. */
export async function lookupImageTargetsAction(itemIds: number[]): Promise<ProductImageTarget[]> {
  const ids = [...new Set(itemIds.filter((id) => Number.isSafeInteger(id) && id > 0))];
  const chunks: number[][] = [];
  for (let start = 0; start < ids.length; start += LOOKUP_CHUNK) {
    chunks.push(ids.slice(start, start + LOOKUP_CHUNK));
  }
  return (await Promise.all(chunks.map((chunk) => getImageTargets(chunk)))).flat();
}

export type ImageUploadState =
  | { ok: true; target: ProductImageTarget }
  | { ok: false; message: string };

/** Uploads one picture for one item; a second upload for the same item replaces the first. */
export async function uploadImageAction(formData: FormData): Promise<ImageUploadState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "ไม่มีไฟล์รูป" };
  }
  const result = await uploadProductImage(itemIdOf(formData), file);
  if (!result.ok) {
    return { ok: false, message: result.problem.detail ?? `นำเข้าไม่สำเร็จ (${result.status})` };
  }
  refresh();
  return { ok: true, target: result.data };
}
