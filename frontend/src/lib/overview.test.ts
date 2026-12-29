import { describe, expect, test } from "vitest";
import { CATEGORIES, feedState, importResult, MISSING_IMAGES, statusCounts } from "@/test/fixtures";
import { importAge, latestImports, overviewSummary, tasksOf, type OverviewData } from "./overview";

const review = { items: 0, ruleGroups: 0, ruleGroupItems: 0, mergeableRuleGroups: 0, imageGroups: 0 };
const nothing: OverviewData = { feed: feedState(), review, products: statusCounts(), missingImages: [] };
const file = { loadedAt: "2026-12-28T07:12:00Z", expiresAt: "2026-12-28T13:12:00Z", sizeBytes: 1 };

const tasks = (data: Partial<OverviewData>) => tasksOf({ ...nothing, ...data });
const [feedTask, itemTask, ruleTask, goneTask, sharedImageTask, imageTask] = [0, 1, 2, 3, 4, 5].map((n) => (data: Partial<OverviewData>) => tasks(data)[n]);

describe("what there is to do", () => {
  test("is done when nothing waits", () => {
    expect(tasks({}).map((task) => task.state)).toEqual(Array(6).fill("DONE"));
  });

  test("leads each kind of work to the page where it is done", () => {
    const data = { feed: feedState({ waitingCount: 63, checkableCount: 63 }), review: { ...review, items: 3, ruleGroups: 2, ruleGroupItems: 9, imageGroups: 7 } };
    const all = tasks({ ...data, products: statusCounts({ NOT_IN_LATEST: 38 }), missingImages: MISSING_IMAGES });
    expect(all.map(({ state, count, unit, href }) => [state, count, unit, href])).toEqual([
      ["TODO", 63, "รายการ", "/admin/feed"],
      ["TODO", 3, "รายการ", "/admin/item-review"],
      ["TODO", 2, "กลุ่ม", "/admin/rule-groups?status=WAITING"],
      ["TODO", 38, "รายการ", "/admin/products?status=NOT_IN_LATEST"],
      ["TODO", 7, "กลุ่ม", "/admin/image-review"],
      ["TODO", 3, "รายการ", "/admin/image-export"],
    ]);
  });

  test("says why new items wait for a check of their group", () => {
    expect(itemTask({ review: { ...review, items: 3 } }).detail).toBe("ไฟล์จัดไว้กับสินค้าจากหลายกลุ่ม รอยืนยันกลุ่มก่อนขึ้นเว็บ");
  });

  test("says that a picture waits to be used by the other items", () => {
    expect(sharedImageTask({ review: { ...review, imageGroups: 1 } })).toMatchObject({
      title: "REVIEW รูปสินค้า",
      detail: "มีรูปแล้ว รอเลือกว่ารายการไหนในกลุ่มใช้รูปเดียวกัน",
    });
  });

  test("says that the pictures to review cannot be counted when their folder cannot be read, and still counts the rest", () => {
    const counts = { ...review, items: 3, imageGroups: null };
    expect(sharedImageTask({ review: counts })).toMatchObject({ state: "UNKNOWN", detail: "อ่านจำนวนไม่ได้ในตอนนี้" });
    expect(itemTask({ review: counts })).toMatchObject({ state: "TODO", count: 3 });
  });

  test("says how many of the items that wait for the feed are off the site for want of a price", () => {
    const feed = feedState({ waitingCount: 63, checkableCount: 63 });
    expect(feedTask({ feed, products: statusCounts({ PRICE_PENDING: 12 }) }).detail).toBe(
      "รอราคา รูป หรือประเภทร้าน ในนี้ 12 รายการยังไม่ขึ้นเว็บเพราะไม่มีราคา",
    );
    expect(feedTask({ feed }).detail).toBe("รอราคา รูป หรือประเภทร้าน");
    expect(feedTask({ feed, products: null }).detail).toBe("รอราคา รูป หรือประเภทร้าน");
  });

  test.each([
    ["LOAD", "กำลังโหลดไฟล์ feed เสร็จแล้วจึงเช็คได้"],
    ["CHECK", "กำลังเช็คกับไฟล์ feed"],
  ] as const)("the feed job %s runs, so there is nothing to do about it", (running, detail) => {
    expect(feedTask({ feed: feedState({ running, waitingCount: 63 }) })).toMatchObject({ state: "RUNS", count: 63, detail });
  });

  test("items the present file does not have wait for another file", () => {
    expect(feedTask({ feed: feedState({ file, waitingCount: 5, checkableCount: 0 }) })).toMatchObject({
      state: "WAITS",
      count: 5,
      detail: "เช็คแล้วไม่พบในไฟล์นี้ ต้องรอไฟล์ใหม่",
    });
  });

  test("while Shopee refuses a load the items wait, unless a file is there to check with", () => {
    const refused = { waitingCount: 63, checkableCount: 63, retryAt: "2026-12-28T09:30:00Z" };
    expect(feedTask({ feed: feedState(refused) })).toMatchObject({ state: "WAITS", detail: "Shopee ให้รอ โหลดไฟล์ได้หลัง 16:30" });
    expect(feedTask({ feed: feedState({ ...refused, file }) }).state).toBe("TODO");
  });

  test("neither a stored file nor a refused load is work when no item waits", () => {
    expect(feedTask({ feed: feedState({ file }) }).state).toBe("DONE");
    expect(feedTask({ feed: feedState({ retryAt: "2026-12-28T09:30:00Z" }) }).state).toBe("DONE");
  });

  test("a new file is there to check the waiting items with", () => {
    expect(feedTask({ feed: feedState({ file, waitingCount: 63, checkableCount: 58 }) })).toMatchObject({ state: "TODO", count: 63 });
  });

  test("rule groups that only can be merged count when none waits", () => {
    expect(ruleTask({ review: { ...review, ruleGroups: 2, ruleGroupItems: 9, mergeableRuleGroups: 4 } })).toMatchObject({
      title: "REVIEW กลุ่มตามกฎ",
      count: 2,
      detail: "สินค้า 9 รายการยังไม่ขึ้นเว็บจนกว่าจะยืนยัน · ยุบรวมได้อีก 4 กลุ่ม",
    });
    expect(ruleTask({ review: { ...review, mergeableRuleGroups: 4 } })).toMatchObject({
      title: "ยุบรวมกลุ่มตามกฎ",
      state: "TODO",
      count: 4,
      unit: "กลุ่ม",
      detail: "ไม่มีสินค้ารอ แต่กระจายอยู่หลายกลุ่มตามชื่อ",
      href: "/admin/rule-groups?status=MERGEABLE",
    });
  });

  test("what cannot be read is neither work nor done, and leaves the others alone", () => {
    expect(feedTask({ feed: null })).toMatchObject({ state: "UNKNOWN", detail: "อ่านสถานะ feed ไม่ได้ในตอนนี้" });
    expect(itemTask({ review: null })).toMatchObject({ state: "UNKNOWN", detail: "อ่านจำนวนไม่ได้ในตอนนี้" });
    expect(ruleTask({ review: null })).toMatchObject({ state: "UNKNOWN", title: "REVIEW กลุ่มตามกฎ" });
    expect(sharedImageTask({ review: null }).state).toBe("UNKNOWN");
    expect(goneTask({ products: null }).state).toBe("UNKNOWN");
    expect(imageTask({ missingImages: null }).state).toBe("UNKNOWN");
    expect(tasks({ missingImages: null }).slice(0, 5).map((task) => task.state)).toEqual(Array(5).fill("DONE"));
  });
});

describe("the line under the heading", () => {
  test("counts the kinds of work that can be done now", () => {
    expect(overviewSummary(tasks({ missingImages: MISSING_IMAGES, products: statusCounts({ NOT_IN_LATEST: 1 }) }))).toBe("มีงานค้าง 2 อย่าง");
    expect(overviewSummary(tasks({ feed: feedState({ running: "LOAD" }) }))).toBe("ไม่มีงานค้าง");
  });

  test("does not call the work done when some of it cannot be read", () => {
    expect(overviewSummary(tasks({ review: null }))).toBe("อ่านข้อมูลบางส่วนไม่ได้ในตอนนี้");
    expect(overviewSummary(tasks({ review: null, missingImages: MISSING_IMAGES }))).toBe("มีงานค้าง 1 อย่าง");
  });
});

describe("the latest import of each keyword", () => {
  test("lists every keyword, the one imported longest ago first, before them those never imported", () => {
    const old = importResult({ categoryCode: "IPHONE", importedAt: "2026-12-01T03:00:00Z" });
    const fresh = importResult({ categoryCode: "DRPONG", importedAt: "2026-12-28T03:00:00Z" });
    expect(latestImports(CATEGORIES, [fresh, old])).toEqual([
      { code: "EUCERIN", name: "Eucerin", last: null },
      { code: "IPHONE", name: "iPhone", last: old },
      { code: "DRPONG", name: "Dr. PONG", last: fresh },
    ]);
  });
});

describe("the age of an import", () => {
  const now = "2026-12-28T08:00:00Z";

  test.each([
    ["2026-12-28T03:05:00Z", "วันนี้ 10:05", false],
    // 23:30 and 00:30 in Thailand, on two days though an hour apart
    ["2026-12-27T17:30:00Z", "วันนี้ 00:30", false],
    ["2026-12-27T16:30:00Z", "เมื่อวาน 23:30", false],
    ["2026-12-21T03:00:00Z", "7 วันก่อน", false],
    ["2026-12-20T03:00:00Z", "8 วันก่อน", true],
  ])("of %s is %s", (importedAt, text, old) => {
    expect(importAge(importedAt, now)).toEqual({ text, old });
  });
});
