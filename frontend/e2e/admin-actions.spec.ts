import { expect, type Page, test } from "@playwright/test";
import { adminLogin, compareLink, NIGHT_CREAM, offerCards, SUNSCREEN } from "./support";

test.use({ httpCredentials: adminLogin() });

/** The group code (PT000000) the shop page gives a product type. */
async function groupCodeOf(page: Page, typeName: string): Promise<string> {
  await page.goto("/");
  const href = await compareLink(page, typeName).getAttribute("href");
  const code = href?.match(/PT\d{6}/)?.[0];
  if (!code) {
    throw new Error(`No group code in the link of ${typeName}: ${href}`);
  }
  return code;
}

/** The admin's row of one item (with the one below it for moving and messages), found by its id. */
async function itemRow(page: Page, itemId: string) {
  await page.goto("/admin/products");
  await page.getByLabel("รหัสสินค้า").fill(itemId);
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`itemId=${itemId}`));
  const row = page.getByRole("rowgroup").filter({ hasText: itemId });
  await expect(row).toHaveCount(1);
  return row;
}

test.describe.configure({ mode: "serial" });

test("the admin moves an item into another group, and shoppers see it there", async ({ page }) => {
  const sunscreen = await groupCodeOf(page, SUNSCREEN);
  const row = await itemRow(page, "900000000007");

  await row.getByRole("button", { name: "ย้ายกลุ่ม" }).click();
  await row.getByRole("textbox", { name: "ย้ายไปกลุ่ม" }).fill(sunscreen.toLowerCase());
  await row.getByRole("button", { name: "ย้าย", exact: true }).click();
  await expect(row.getByText(`ย้ายไป ${sunscreen} แล้ว`)).toBeVisible();

  await page.goto(`/types/${sunscreen}`);
  await expect(page.getByRole("listitem").filter({ hasText: NIGHT_CREAM })).toHaveCount(1);
});

test("the admin takes an item off sale and puts it back, and shoppers see the difference", async ({ page }) => {
  const sunscreen = await groupCodeOf(page, SUNSCREEN);
  const offer = page.getByRole("article").filter({ hasText: "E2E Shop Gamma" });
  const row = await itemRow(page, "900000000003");
  const sale = row.getByRole("switch", { name: "เปิดขาย" });
  await expect(sale).toBeChecked();

  await sale.click();
  // The item stays in the admin's list, so it can be put back.
  await expect(sale).not.toBeChecked();
  await expect(row.getByText("เลิกขาย", { exact: true })).toBeVisible();
  await page.goto(`/types/${sunscreen}`);
  await expect(offerCards(page).first()).toContainText(SUNSCREEN);
  await expect(offer).toHaveCount(0);

  // Among the discontinued items the row leaves the list once it is back on sale; what came of it stays.
  await page.goto("/admin/products?status=DISCONTINUED");
  await sale.click();
  await expect(sale).toHaveCount(0);
  await expect(page.getByText(/^สินค้า 900000000003: เปิดขายแล้ว แสดงบนเว็บด้วยราคาเดิม ฿/)).toBeVisible();
  await itemRow(page, "900000000003");
  await expect(sale).toBeChecked();
  await expect(row.getByText("ปกติ", { exact: true })).toBeVisible();
  await page.goto(`/types/${sunscreen}`);
  await expect(offer).toHaveCount(1);
});

test("the status cards and the search narrow the list together, and one button clears both", async ({ page }) => {
  await page.goto("/admin/products");
  const cards = page.getByRole("navigation", { name: "กรองตามสถานะ" });
  const rows = page.getByRole("rowgroup").filter({ has: page.getByRole("switch") });
  // The page arrives before its list does; counting takes what is there at that moment.
  await expect(rows).not.toHaveCount(0);
  const all = await rows.count();

  await cards.getByRole("link", { name: /^ปกติ/ }).click();
  await expect(page).toHaveURL(/status=OK/);
  await page.getByLabel("ร้านค้า").fill("gamma");
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();
  await expect(page).toHaveURL(/shop=gamma/);
  await expect(page).toHaveURL(/status=OK/);
  await expect(rows.filter({ hasNotText: "E2E Shop Gamma" })).toHaveCount(0);
  await expect(cards.getByRole("link", { name: /^ปกติ/ })).toContainText(String(await rows.count()));

  await page.getByRole("button", { name: "ล้างค่าการค้นหา" }).click();
  await expect(page).toHaveURL("/admin/products");
  await expect(rows).toHaveCount(all);
});

for (const path of ["/admin", "/admin/feed"]) {
  test(`the feed buttons on ${path} are off and say why when no feed link is set`, async ({ page }) => {
    await page.goto(path);
    const load = page.getByRole("button", { name: "โหลดไฟล์ feed" });
    await expect(load).toBeDisabled();
    await expect(load).toHaveAccessibleDescription("ยังไม่ได้ตั้งค่า FEED_URL");
    const check = page.getByRole("button", { name: "เช็คข้อมูล" });
    await expect(check).toBeDisabled();
    await expect(check).toHaveAccessibleDescription(/โหลดไฟล์ก่อนจึงเช็คได้$/);
  });
}
