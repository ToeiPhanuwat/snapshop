import "server-only";

import { headers } from "next/headers";
import { basicAuthHeader, isAdminAuthorization } from "@/lib/auth";
import type {
  AdminProduct,
  AdminProductType,
  FeedSyncRun,
  ImportPreview,
  ImportResult,
  InboxFile,
  Page,
  ProductImageTarget,
  ProductStatus,
  RuleGroupReview,
} from "@/types/api";
import { query, request, type Result } from "./http";

/** Every admin call checks the caller again: proxy.ts is only the first gate. */
async function requireAdmin(): Promise<void> {
  if (!isAdminAuthorization((await headers()).get("authorization"))) {
    throw new Error("Unauthorized");
  }
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
  await requireAdmin();
  return request<T>(path, { ...init, headers: { ...init.headers, Authorization: basicAuthHeader() } });
}

async function adminGet<T>(path: string): Promise<T> {
  const result = await adminRequest<T>(path);
  if (!result.ok) {
    throw new Error(`Backend ${result.status} for ${path}: ${result.problem.detail ?? ""}`);
  }
  return result.data;
}

export function getAdminProducts(params: {
  status?: ProductStatus;
  typeCode?: string;
  q?: string;
  page?: number;
}): Promise<Page<AdminProduct>> {
  return adminGet("/api/admin/products" + query({ ...params, size: 100 }));
}

export function getAdminTypes(params: { q?: string; page?: number }): Promise<Page<AdminProductType>> {
  return adminGet("/api/admin/product-types" + query({ ...params, size: 100 }));
}

export function getRecentImports(): Promise<ImportResult[]> {
  return adminGet("/api/admin/imports");
}

export function importFile(file: File): Promise<Result<ImportResult>> {
  const body = new FormData();
  body.set("file", file);
  return adminRequest("/api/admin/imports", { method: "POST", body });
}

export function resolveReview(itemId: number): Promise<Result<AdminProduct>> {
  return adminRequest(`/api/admin/products/${itemId}/resolve`, { method: "POST" });
}

export function moveProduct(itemId: number, productTypeCode: string): Promise<Result<AdminProduct>> {
  return adminRequest(`/api/admin/products/${itemId}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productTypeCode }),
  });
}

export function getRuleGroups(): Promise<RuleGroupReview[]> {
  return adminGet("/api/admin/rule-groups");
}

/** Merges the ticked name groups into the rule group and passes its items; 409 says why it was refused. */
export function confirmRuleGroup(code: string, mergeTypeCodes: string[]): Promise<Result<void>> {
  return adminRequest(`/api/admin/rule-groups/${encodeURIComponent(code)}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mergeTypeCodes }),
  });
}

export function markDiscontinued(itemId: number): Promise<Result<void>> {
  return adminRequest(`/api/admin/products/${itemId}/deactivate`, { method: "POST" });
}

const inboxPath = (name: string) => `/api/admin/inbox/${encodeURIComponent(name)}`;

export function getInbox(): Promise<InboxFile[]> {
  return adminGet("/api/admin/inbox");
}

/** 400 carries the file's row errors, 404 means the file is gone; both are shown to the admin, not thrown. */
export function previewInbox(name: string): Promise<Result<ImportPreview>> {
  return adminRequest(`${inboxPath(name)}/preview`);
}

export function importInbox(name: string): Promise<Result<ImportResult>> {
  return adminRequest(`${inboxPath(name)}/import`, { method: "POST" });
}

export function discardInbox(name: string): Promise<Result<void>> {
  return adminRequest(`${inboxPath(name)}/discard`, { method: "POST" });
}

export function getFeedSyncs(): Promise<FeedSyncRun[]> {
  return adminGet("/api/admin/feed-syncs");
}

/** 409 means no feed link is set, nothing is waiting, or a look-up is already running; the admin reads it. */
export function retryFeedSync(): Promise<Result<void>> {
  return adminRequest("/api/admin/feed-syncs", { method: "POST" });
}

/** The items among these ids that exist, with the pictures they have now; unknown ids are left out. */
export async function getImageTargets(itemIds: number[]): Promise<ProductImageTarget[]> {
  if (itemIds.length === 0) {
    return [];
  }
  return adminGet("/api/admin/product-images?" + itemIds.map((id) => `itemIds=${id}`).join("&"));
}

/** 404 = no such item, 400 = not a JPG/PNG/WEBP or too large; both are shown to the admin. */
export function uploadProductImage(itemId: number, file: File): Promise<Result<ProductImageTarget>> {
  const body = new FormData();
  body.set("file", file);
  return adminRequest(`/api/admin/product-images/${itemId}`, { method: "PUT", body });
}
