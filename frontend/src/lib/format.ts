import type { AdminProductStatus, AdminTypeStatus, ShopType, TypeKind } from "@/types/api";

const baht = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 2 });
const dateTime = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });

export function formatPrice(price: number | null): string {
  return price === null ? "ไม่ทราบราคา" : baht.format(price);
}

/** The lowest and the highest price of some items, as one price when they are the same. */
export function formatPriceRange(min: number, max: number): string {
  return min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`;
}

/** A price on the shop-facing pages: whole baht without the ".00". */
export function formatStartingPrice(price: number): string {
  return Number.isInteger(price) ? `฿${price.toLocaleString("th-TH")}` : formatPrice(price);
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export const SHOP_TYPE_LABEL: Record<ShopType, string> = {
  MALL: "Mall",
  PREFERRED: "ร้านแนะนำ",
  REGULAR: "ทั่วไป",
};

export const TYPE_KIND_LABEL: Record<TypeKind, string> = { NAME: "กลุ่มตามชื่อ", RULE: "กลุ่มตามกฎ" };

export const TYPE_STATUS_LABEL: Record<AdminTypeStatus, string> = {
  ON_SITE: "แสดงบนเว็บ",
  HIDDEN: "ไม่แสดง",
  MERGED: "รวมเข้ากลุ่มอื่นแล้ว",
};

export const RULE_GROUP_STATUS_LABEL = { WAITING: "รอ REVIEW", MERGEABLE: "ยุบรวมได้" };

export const STATUS_LABEL: Record<AdminProductStatus, string> = {
  OK: "ปกติ",
  NOT_IN_LATEST: "ไม่อยู่ในรอบล่าสุด",
  TEST: "สินค้าทดสอบ",
  OUT_OF_STOCK: "สินค้าหมด",
  REVIEW: "รอตรวจ",
  PRICE_PENDING: "รอราคาจากฟีด",
  DISCONTINUED: "เลิกขาย",
};
