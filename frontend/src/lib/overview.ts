// What the admin overview says: the work that waits, and how old each keyword's data is.

import type { AdminProductStatus, Category, FeedState, ImportResult, MissingImages, ReviewCounts } from "@/types/api";
import { formatClock } from "./duration";
import { NO_PRODUCT_FILTERS, productsHref } from "./productFilters";
import { NO_RULE_GROUP_FILTERS, ruleGroupsHref } from "./ruleGroupFilters";

/** What the overview reads; null = it could not be read, and only that is missing from the page. */
export interface OverviewData {
  feed: FeedState | null;
  review: ReviewCounts | null;
  products: Record<AdminProductStatus, number> | null;
  missingImages: MissingImages[] | null;
}

export type TaskKind = "FEED" | "ITEM_REVIEW" | "RULE_REVIEW" | "RULE_MERGE" | "NOT_IN_LATEST" | "IMAGE_REVIEW" | "NO_IMAGE";

/** Only TODO is work: WAITS and RUNS are not finished, but there is nothing the admin can do about them now. */
export type TaskState = "TODO" | "WAITS" | "RUNS" | "DONE" | "UNKNOWN";

export interface Task {
  kind: TaskKind;
  title: string;
  state: TaskState;
  count: number;
  unit: string;
  detail: string;
  href: string;
}

const n = (value: number) => value.toLocaleString("th-TH");

export function tasksOf({ feed, review, products, missingImages }: OverviewData): Task[] {
  return [
    feedTask(feed, products),
    counted(review?.items, {
      kind: "ITEM_REVIEW",
      title: "REVIEW กลุ่มสินค้า",
      unit: "รายการ",
      detail: "ไฟล์จัดไว้กับสินค้าจากหลายกลุ่ม รอยืนยันกลุ่มก่อนขึ้นเว็บ",
      href: "/admin/item-review",
    }),
    ruleTask(review),
    counted(products?.NOT_IN_LATEST, {
      kind: "NOT_IN_LATEST",
      title: "ตรวจสินค้าที่หายจากไฟล์ล่าสุด",
      unit: "รายการ",
      detail: "ซ่อนจากเว็บแล้ว ถ้าเลิกขายจริงให้ปิดสวิตช์ “เปิดขาย”",
      href: productsHref({ ...NO_PRODUCT_FILTERS, status: "NOT_IN_LATEST" }),
    }),
    counted(review?.imageGroups, {
      kind: "IMAGE_REVIEW",
      title: "REVIEW รูปสินค้า",
      unit: "กลุ่ม",
      detail: "มีรูปแล้ว รอเลือกว่ารายการไหนในกลุ่มใช้รูปเดียวกัน",
      href: "/admin/image-review",
    }),
    counted(missingImages?.reduce((sum, { missingItemIds }) => sum + missingItemIds.length, 0), {
      kind: "NO_IMAGE",
      title: "หารูปให้สินค้า",
      unit: "รายการ",
      detail: "ไม่มีทั้งรูปจาก feed และรูปที่นำเข้า ลูกค้าเห็น “ยังไม่มีรูป”",
      href: "/admin/image-export",
    }),
  ];
}

/** Work that can always be done as long as there is any. */
function counted(count: number | null | undefined, task: Omit<Task, "state" | "count">): Task {
  if (count == null) {
    return { ...task, state: "UNKNOWN", count: 0, detail: "อ่านจำนวนไม่ได้ในตอนนี้" };
  }
  return { ...task, state: count > 0 ? "TODO" : "DONE", count };
}

function feedTask(feed: FeedState | null, products: OverviewData["products"]): Task {
  const [state, detail] = feedProgress(feed, products);
  return { kind: "FEED", title: "เช็คข้อมูลจาก feed", state, count: feed?.waitingCount ?? 0, unit: "รายการ", detail, href: "/admin/feed" };
}

function feedProgress(feed: FeedState | null, products: OverviewData["products"]): [TaskState, string] {
  if (!feed) {
    return ["UNKNOWN", "อ่านสถานะ feed ไม่ได้ในตอนนี้"];
  }
  if (feed.running) {
    return ["RUNS", feed.running === "LOAD" ? "กำลังโหลดไฟล์ feed เสร็จแล้วจึงเช็คได้" : "กำลังเช็คกับไฟล์ feed"];
  }
  if (feed.file && feed.waitingCount > 0 && feed.checkableCount === 0) {
    return ["WAITS", "เช็คแล้วไม่พบในไฟล์นี้ ต้องรอไฟล์ใหม่"];
  }
  if (!feed.file && feed.waitingCount > 0 && feed.retryAt) {
    return ["WAITS", `Shopee ให้รอ โหลดไฟล์ได้หลัง ${formatClock(feed.retryAt)}`];
  }
  const noPrice = products?.PRICE_PENDING ? ` ในนี้ ${n(products.PRICE_PENDING)} รายการยังไม่ขึ้นเว็บเพราะไม่มีราคา` : "";
  return [feed.waitingCount > 0 ? "TODO" : "DONE", `รอราคา รูป หรือประเภทร้าน${noPrice}`];
}

/** Items waiting come first; groups that could be merged are only asked for once none waits. */
function ruleTask(review: ReviewCounts | null): Task {
  const { ruleGroups = 0, ruleGroupItems = 0, mergeableRuleGroups = 0 } = review ?? {};
  if (ruleGroups === 0 && mergeableRuleGroups > 0) {
    return counted(mergeableRuleGroups, {
      kind: "RULE_MERGE",
      title: "ยุบรวมกลุ่มตามกฎ",
      unit: "กลุ่ม",
      detail: "ไม่มีสินค้ารอ แต่กระจายอยู่หลายกลุ่มตามชื่อ",
      href: ruleGroupsHref({ ...NO_RULE_GROUP_FILTERS, status: "MERGEABLE" }),
    });
  }
  const alsoMergeable = mergeableRuleGroups > 0 ? ` · ยุบรวมได้อีก ${n(mergeableRuleGroups)} กลุ่ม` : "";
  return counted(review?.ruleGroups, {
    kind: "RULE_REVIEW",
    title: "REVIEW กลุ่มตามกฎ",
    unit: "กลุ่ม",
    detail: `สินค้า ${n(ruleGroupItems)} รายการยังไม่ขึ้นเว็บจนกว่าจะยืนยัน${alsoMergeable}`,
    href: ruleGroupsHref({ ...NO_RULE_GROUP_FILTERS, status: "WAITING" }),
  });
}

/** The line under the page's heading. */
export function overviewSummary(tasks: Task[]): string {
  const open = tasks.filter((task) => task.state === "TODO").length;
  if (open > 0) {
    return `มีงานค้าง ${n(open)} อย่าง`;
  }
  return tasks.some((task) => task.state === "UNKNOWN") ? "อ่านข้อมูลบางส่วนไม่ได้ในตอนนี้" : "ไม่มีงานค้าง";
}

export interface KeywordImport {
  code: string;
  name: string;
  /** null when it was never imported. */
  last: ImportResult | null;
}

/** Every search keyword with its latest import, the one that waits longest for a new file first. */
export function latestImports(categories: Category[], imports: ImportResult[]): KeywordImport[] {
  const importedAt = ({ last }: KeywordImport) => (last ? Date.parse(last.importedAt) : 0);
  return categories
    .flatMap((category) => category.keywords)
    .map(({ code, name }) => ({ code, name, last: imports.find((i) => i.categoryCode === code) ?? null }))
    .sort((a, b) => importedAt(a) - importedAt(b));
}

/** Prices older than this deserve a new file. */
export const FRESH_DAYS = 7;

const HOUR = 3_600_000;

/** The calendar day in Thailand, which has no daylight saving time. */
const thaiDay = (iso: string) => Math.floor((Date.parse(iso) + 7 * HOUR) / (24 * HOUR));

export function importAge(importedAt: string, now: string): { text: string; old: boolean } {
  const days = thaiDay(now) - thaiDay(importedAt);
  if (days < 2) {
    return { text: `${days < 1 ? "วันนี้" : "เมื่อวาน"} ${formatClock(importedAt)}`, old: false };
  }
  return { text: `${n(days)} วันก่อน`, old: days > FRESH_DAYS };
}
