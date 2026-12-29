import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The sample file every run imports: ten name groups, one price written as "1.0พัน", one item without a pair,
 * a rule group over two one-item name groups (waits for review), one that equals its name group (passes), one
 * over two name groups of two items each (passes, and can still be merged) and one over a single item (waits) that
 * has a name like a group on the site.
 */
export const sampleFile = path.join(__dirname, "fixtures", "e2e-import.csv");

export const SUNSCREEN = "Dr.PONG E2E Sunscreen SPF50";
export const SERUM = "Dr.PONG E2E Vitamin C Serum";
export const NIGHT_CREAM = "Dr.PONG E2E Night Cream";
/** Rule group over the name groups AQUA_GEL_SMALL and AQUA_GEL_BOX. */
export const AQUA_GEL = "E2E Aqua Gel";
export const AQUA_GEL_SMALL = "Dr.PONG E2E Aqua Gel 10 g";
export const AQUA_GEL_BOX = "Dr.PONG E2E Aqua Gel x6";
/** Name group whose items are exactly the rule group "E2E CoQ10". */
export const COQ10 = "Dr.PONG E2E CoQ10 30 mg";
/** Rule group over the name groups TONER_SMALL and TONER_BIG, which both show on their own. */
export const TONER = "E2E Toner";
export const TONER_SMALL = "Dr.PONG E2E Toner 100 ml";
export const TONER_BIG = "Dr.PONG E2E Toner 200 ml";
/** Rule group over the one item of PEEL_SMALL; PEEL_BIG is on the site and in no rule group. */
export const PEEL = "E2E Peel Mask";
export const PEEL_SMALL = "Dr.PONG E2E Peel Mask 25 g";
export const PEEL_BIG = "Dr.PONG E2E Peel Mask 50 g";

/** A product type's card on the home page. */
export function card(page: Page, name: string) {
  return page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
}

/** The link on a card to the comparison of its offers (only cards with two or more have it). */
export function compareLink(page: Page, name: string) {
  return card(page, name).getByRole("link", { name: /^เช็ค \d+ ข้อเสนอ$/ });
}

/** The offer cards of a comparison page. Only they have a button with exactly this name, so none match elsewhere. */
export function offerCards(page: Page) {
  return page.getByRole("article").filter({ has: page.getByRole("link", { name: "ไปที่ร้านค้า", exact: true }) });
}

/** An entry of the admin's menu. */
export function menuEntry(page: Page, name: string | RegExp) {
  return page.getByRole("navigation", { name: "เมนูผู้ดูแล" }).getByRole("link", { name });
}

/** Adds a search keyword on the import page, which then has it chosen for the next file. */
export async function addKeyword(page: Page, code: string, name: string) {
  await page.getByText("เพิ่มคำค้นใหม่").click();
  await page.getByLabel(/^รหัส/).fill(code);
  await page.getByLabel(/^ชื่อที่แสดง/).fill(name);
  await page.getByRole("button", { name: "เพิ่มคำค้น", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" })).toHaveValue(code.toUpperCase());
}

/** The item id is 900000000200 + id; the group is the one the file puts the item in. */
export type SampleItem = [id: number, name: string, price: number, group: string];

/** Imports a file with these items for the keyword chosen on the import page. */
export async function importItems(page: Page, ...items: SampleItem[]) {
  const [header] = readFileSync(sampleFile, "utf8").split(/\r?\n/);
  const groups = [...new Set(items.map(([, , , group]) => group))];
  const rows = items.map(([id, name, price, group]) => {
    const itemId = 900000000200 + id;
    const label = `E${groups.indexOf(group) + 1}`;
    return `${itemId},,${name},${price},1,E2E Shop ${id},5%,฿1.00,https://shopee.co.th/product/700000001/${itemId},https://s.shopee.co.th/e2e${200 + id},${label},${group},,`;
  });
  const buffer = Buffer.from([header, ...rows, ""].join("\n"));
  await page.getByLabel(/ไฟล์ CSV/).setInputFiles({ name: "items.csv", mimeType: "text/csv", buffer });
  await page.getByRole("button", { name: "นำเข้าไฟล์นี้" }).click();
  await expect(page.getByText("นำเข้าสำเร็จ")).toBeVisible();
}

/** Drops files from the computer on an element the way a person does: the browser itself acts on the drop. */
export async function dropFiles(page: Page, target: Locator, files: string[]) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) {
    throw new Error("The drop target is not on the page");
  }
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files, dragOperationsMask: 1 };
  const browser = await page.context().newCDPSession(page);
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await browser.send("Input.dispatchDragEvent", { type, ...at, data });
  }
  await browser.detach();
}

/** The test stack's admin login from .env.test, for `test.use({ httpCredentials: adminLogin() })`. */
export function adminLogin(): { username: string; password: string } {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) {
    throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD must be set in .env.test");
  }
  return { username, password };
}
