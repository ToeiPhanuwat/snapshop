"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  confirmRuleGroup,
  discardInbox,
  getImageTargets,
  importFile,
  importInbox,
  markDiscontinued,
  moveProduct,
  resolveReview,
  retryFeedSync,
  uploadProductImage,
} from "@/lib/api/admin";
import type { Result } from "@/lib/api/http";
import type { ImportResult, ProductImageTarget } from "@/types/api";

/** What an admin form shows after its action ran. */
export type ActionState = {
  ok: boolean;
  message: string;
  errors?: string[];
  result?: ImportResult;
} | null;

function failure(result: Extract<Result<unknown>, { ok: false }>): ActionState {
  return { ok: false, message: result.problem.detail ?? `เกิดข้อผิดพลาด (${result.status})`, errors: result.problem.errors };
}

function itemIdOf(formData: FormData): number {
  const itemId = Number(formData.get("itemId"));
  if (!Number.isSafeInteger(itemId) || itemId <= 0) {
    throw new Error("itemId ไม่ถูกต้อง");
  }
  return itemId;
}

export async function importAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "กรุณาเลือกไฟล์ CSV" };
  }
  const result = await importFile(file);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: "นำเข้าสำเร็จ", result: result.data };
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
  const code = String(formData.get("productTypeCode") ?? "").trim().toUpperCase();
  if (!code) {
    return { ok: false, message: "กรุณาใส่รหัสกลุ่ม เช่น PT000001" };
  }
  const result = await moveProduct(itemIdOf(formData), code);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: `ย้ายไป ${code} แล้ว` };
}

export async function deactivateAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const result = await markDiscontinued(itemIdOf(formData));
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: "บันทึกว่าเลิกขายแล้ว" };
}

/** Confirms one rule group: the ticked name groups ("merge") join it, and all its items pass review. */
export async function confirmRuleGroupAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "");
  if (!code) {
    throw new Error("ไม่มีรหัสกลุ่ม R");
  }
  const merge = formData.getAll("merge").map(String);
  const result = await confirmRuleGroup(code, merge);
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: `ยืนยัน ${code} แล้ว: รวม ${merge.length} กลุ่ม` };
}

function fileNameOf(formData: FormData): string {
  const name = String(formData.get("name") ?? "");
  if (!name) {
    throw new Error("ไม่มีชื่อไฟล์");
  }
  return name;
}

/** Imports a file from the inbox, then goes back to the inbox list with the result. */
export async function importInboxAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const name = fileNameOf(formData);
  const result = await importInbox(name);
  if (!result.ok) {
    return failure(result);
  }
  const r = result.data;
  redirect(
    `/admin/inbox?done=${encodeURIComponent(
      `นำเข้า ${name} แล้ว: ใหม่ ${r.insertedCount}, ราคาเปลี่ยน ${r.priceChangedCount}, ซ่อน ${r.notInLatestCount}, กลุ่มใหม่ ${r.newTypeCount}`,
    )}`,
  );
}

export async function discardInboxAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const name = fileNameOf(formData);
  const result = await discardInbox(name);
  if (!result.ok) {
    return failure(result);
  }
  redirect(`/admin/inbox?done=${encodeURIComponent(`ทิ้งไฟล์ ${name} แล้ว (ย้ายไป rejected/)`)}`);
}

export async function retryFeedAction(): Promise<ActionState> {
  const result = await retryFeedSync();
  if (!result.ok) {
    return failure(result);
  }
  refresh();
  return { ok: true, message: "เริ่มดึงจากฟีดแล้ว ผลจะขึ้นในรายการด้านล่างเมื่อเสร็จ" };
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
    return { ok: false, message: result.problem.detail ?? `อัปโหลดไม่สำเร็จ (${result.status})` };
  }
  refresh();
  return { ok: true, target: result.data };
}
