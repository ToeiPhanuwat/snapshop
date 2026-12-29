import "server-only";

import { headers } from "next/headers";
import { cache } from "react";
import { basicAuthHeader, isAdminAuthorization } from "@/lib/auth";
import type {
  AdminProduct,
  AdminProductDetail,
  AdminProductStatus,
  AdminProductType,
  AdminTypeSort,
  AdminTypeStatus,
  Category,
  FeedLoad,
  FeedState,
  FeedSyncRun,
  ImageReview,
  ImportPreview,
  ImportResult,
  ItemReview,
  Keyword,
  MissingImages,
  Page,
  ProductImageTarget,
  ReviewCounts,
  RuleGroupReview,
  ShopType,
  TypeKind,
} from "@/types/api";
import { query, request, requestOrNull, type Result } from "./http";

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

/** What the admin searches items by; empty fields are left out, and the ones given must all match. */
export interface AdminProductSearch {
  name?: string;
  shop?: string;
  itemId?: string;
  typeCode?: string;
  shopType?: ShopType | "";
}

export function getAdminProducts(
  params: AdminProductSearch & { status?: AdminProductStatus | ""; page?: number; size: number },
): Promise<Page<AdminProduct>> {
  return adminGet("/api/admin/products" + query({ ...params }));
}

/** Everything stored about one item; null when there is no such item. */
export async function getAdminProduct(itemId: string): Promise<AdminProductDetail | null> {
  await requireAdmin();
  return requestOrNull(`/api/admin/products/${itemId}`, { headers: { Authorization: basicAuthHeader() } });
}

/** How many items the search finds in each status. */
export function getProductStatusCounts(search: AdminProductSearch): Promise<Record<AdminProductStatus, number>> {
  return adminGet("/api/admin/products/status-counts" + query({ ...search }));
}

/** What the admin searches groups by; empty fields are left out, and the ones given must all match. */
export interface AdminTypeSearch {
  name?: string;
  code?: string;
  kind?: TypeKind | "";
}

export function getAdminTypes(
  params: AdminTypeSearch & { status?: AdminTypeStatus | ""; sort?: AdminTypeSort; page?: number; size: number },
): Promise<Page<AdminProductType>> {
  return adminGet("/api/admin/product-types" + query({ ...params }));
}

/** How many groups the search finds in each status. */
export function getTypeStatusCounts(search: AdminTypeSearch): Promise<Record<AdminTypeStatus, number>> {
  return adminGet("/api/admin/product-types/status-counts" + query({ ...search }));
}

export function getRecentImports(): Promise<ImportResult[]> {
  return adminGet("/api/admin/imports");
}

/** The latest import of every search keyword that has one, newest first. */
export function getLatestImports(): Promise<ImportResult[]> {
  return adminGet("/api/admin/imports/latest");
}

/** Every shop category with its search keywords. */
export function getKeywords(): Promise<Category[]> {
  return adminGet("/api/admin/keywords");
}

/** 409 = the code is taken. */
export function addKeyword(keyword: { code: string; name: string; categoryCode: string }): Promise<Result<Keyword>> {
  return adminRequest("/api/admin/keywords", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(keyword),
  });
}

/** `category` is the code of the search keyword the file was collected with. */
function upload<T>(path: string, file: File, category: string): Promise<Result<T>> {
  const body = new FormData();
  body.set("file", file);
  body.set("category", category);
  return adminRequest(path, { method: "POST", body });
}

export function importFile(file: File, category: string): Promise<Result<ImportResult>> {
  return upload("/api/admin/imports", file, category);
}

/** What importing the file would change; 400 carries the file's row errors. */
export function previewImport(file: File, category: string): Promise<Result<ImportPreview>> {
  return upload("/api/admin/imports/preview", file, category);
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

/** The items outside rule groups whose group has to be checked. */
export function getItemReviews(): Promise<ItemReview[]> {
  return adminGet("/api/admin/item-reviews");
}

/** Puts the item in the group and passes its review; 404 and 409 say why it was refused. */
export function confirmItemReview(itemId: number, productTypeCode: string): Promise<Result<AdminProduct>> {
  return adminRequest(`/api/admin/item-reviews/${itemId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productTypeCode }),
  });
}

/** The groups that have an uploaded picture, with the items that can use it. */
export function getImageReviews(): Promise<ImageReview[]> {
  return adminGet("/api/admin/image-reviews");
}

/** Lets the items use the picture in the version the admin saw; 409 says why it was refused, and then nothing changed. */
export function confirmImageReview(confirmed: { pictureItemId: number; version: number; itemIds: number[] }): Promise<Result<void>> {
  return adminRequest("/api/admin/image-reviews/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(confirmed),
  });
}

/** Asked for by the menu and by the page itself; one render asks the backend once. */
export const getReviewCounts = cache((): Promise<ReviewCounts> => adminGet("/api/admin/review-counts"));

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

/** Puts an item the admin took off sale back; one that is on sale stays as it is. */
export function reactivate(itemId: number): Promise<Result<AdminProduct>> {
  return adminRequest(`/api/admin/products/${itemId}/reactivate`, { method: "POST" });
}

export function getFeedState(): Promise<FeedState> {
  return adminGet("/api/admin/feed");
}

/** Every look-up in the feed file there was, newest first. */
export function getFeedChecks(params: { page: number; size: number }): Promise<Page<FeedSyncRun>> {
  return adminGet("/api/admin/feed/checks" + query(params));
}

/** Every load of the feed file there was, newest first. */
export function getFeedLoads(params: { page: number; size: number }): Promise<Page<FeedLoad>> {
  return adminGet("/api/admin/feed/loads" + query(params));
}

/** The three feed jobs. 409 carries the reason one cannot start now; the admin reads it. */
export function loadFeed(): Promise<Result<void>> {
  return adminRequest("/api/admin/feed/file", { method: "POST" });
}

export function checkFeed(): Promise<Result<void>> {
  return adminRequest("/api/admin/feed/checks", { method: "POST" });
}

export function deleteFeed(): Promise<Result<void>> {
  return adminRequest("/api/admin/feed/file", { method: "DELETE" });
}

/** The items among these ids that exist, with the pictures they have now; unknown ids are left out. */
export async function getImageTargets(itemIds: number[]): Promise<ProductImageTarget[]> {
  if (itemIds.length === 0) {
    return [];
  }
  return adminGet("/api/admin/product-images?" + itemIds.map((id) => `itemIds=${id}`).join("&"));
}

/** Items without any picture, per search keyword. */
export function getMissingImages(): Promise<MissingImages[]> {
  return adminGet("/api/admin/missing-images");
}

/** 404 = no such item, 400 = not a JPG/PNG/WEBP or too large; both are shown to the admin. */
export function uploadProductImage(itemId: number, file: File): Promise<Result<ProductImageTarget>> {
  const body = new FormData();
  body.set("file", file);
  return adminRequest(`/api/admin/product-images/${itemId}`, { method: "PUT", body });
}
