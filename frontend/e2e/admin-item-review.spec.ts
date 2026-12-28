import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { adminLogin, compareLink, offerCards, sampleFile } from "./support";

test.use({ httpCredentials: adminLogin() });

test.describe.configure({ mode: "serial" });

const NO1 = "E2E Cushion NO.01 15g";
const NO2 = "E2E Cushion NO.02 15g";

/** A file with these items: the last digits of the id, the name, the price and the name of the group it puts the item in. */
function cushionFile(...items: [id: number, name: string, price: number, group: string][]) {
  const [header] = readFileSync(sampleFile, "utf8").split(/\r?\n/);
  const groups = [...new Set(items.map(([, , , group]) => group))];
  const rows = items.map(([id, name, price, group]) => {
    const itemId = 900000000200 + id;
    const label = `E${groups.indexOf(group) + 1}`;
    return `${itemId},,${name},${price},1,E2E Shop ${id},5%,฿1.00,https://shopee.co.th/product/700000001/${itemId},https://s.shopee.co.th/e2e${200 + id},${label},${group},,`;
  });
  return { name: "cushion.csv", mimeType: "text/csv", buffer: Buffer.from([header, ...rows, ""].join("\n")) };
}

async function importFile(page: Page, file: ReturnType<typeof cushionFile>) {
  await page.getByLabel(/ไฟล์ CSV/).setInputFiles(file);
  await page.getByRole("button", { name: "นำเข้าไฟล์นี้" }).click();
  await expect(page.getByText("นำเข้าสำเร็จ")).toBeVisible();
}

const card = (page: Page, name: string) => page.getByRole("article", { name });
const menuEntry = (page: Page, name: string | RegExp) =>
  page.getByRole("navigation", { name: "เมนูผู้ดูแล" }).getByRole("link", { name });

test("new items put together with items of two groups wait, and the menu says how many", async ({ page }) => {
  await page.goto("/admin/import");
  await page.getByText("เพิ่มคำค้นใหม่").click();
  await page.getByLabel(/^รหัส/).fill("cushion");
  await page.getByLabel(/^ชื่อที่แสดง/).fill("E2E Cushion");
  await page.getByRole("button", { name: "เพิ่มคำค้น", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" })).toHaveValue("CUSHION");
  const others: [number, string, number, string][] = [
    [6, "E2E Lip Tint 3g", 150, "E2E Lip Tint 3g"],
    [7, "E2E Primer 30ml", 180, "E2E Primer 30ml"],
  ];
  await importFile(page, cushionFile([1, NO1, 100, NO1], [2, NO1, 110, NO1], [3, NO2, 125, NO2], ...others));

  await page.reload();
  await page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" }).selectOption("E2E Cushion");
  await importFile(
    page,
    cushionFile([1, NO1, 100, NO1], [2, NO1, 110, NO1], [3, NO2, 125, NO1], [4, `${NO2} new`, 90, NO1], [5, `${NO1} new`, 95, NO1], ...others),
  );

  await menuEntry(page, /^REVIEW กลุ่มสินค้า\s*รอตรวจ 2$/).click();
  await expect(page).toHaveURL("/admin/item-review");
  await expect(page.getByRole("article")).toHaveCount(2);

  await expect(page.getByText(/^ไฟล์นำเข้าจัดสินค้าใหม่เหล่านี้รวมกับสินค้าเดิมที่อยู่คนละกลุ่ม/)).toBeVisible();
  const example = page.getByText(/^ในระบบ คุชชั่น NO\.01 กับ NO\.02 อยู่คนละกลุ่ม/);
  await expect(example).toBeHidden();
  await page.getByText("ดูตัวอย่าง").click();
  await expect(example).toBeVisible();
});

test("the admin confirms one group and corrects the other, and shoppers see both items", async ({ page }) => {
  await page.goto("/admin/item-review");
  const right = card(page, `${NO1} new`);
  await expect(right.getByRole("radio", { name: NO1 })).toBeChecked();
  await right.getByRole("button", { name: "ยืนยันกลุ่มนี้" }).click();
  await expect(page.getByText("สินค้า 900000000205: ยืนยันกลุ่มแล้ว ขึ้นเว็บแล้ว")).toBeVisible();
  await expect(right).toHaveCount(0);

  const wrong = card(page, `${NO2} new`);
  await wrong.getByRole("radio", { name: NO2 }).check();
  await wrong.getByRole("button", { name: "ย้ายกลุ่มและยืนยัน" }).click();
  await expect(page.getByText(/^สินค้า 900000000204: ย้ายไป PT\d+ แล้ว ขึ้นเว็บแล้ว$/)).toBeVisible();
  await expect(page.getByText("ไม่มีสินค้าที่รอตรวจกลุ่ม")).toBeVisible();
  await expect(menuEntry(page, "REVIEW กลุ่มสินค้า")).not.toContainText("รอตรวจ");

  await page.goto("/?brand=CUSHION");
  await compareLink(page, NO2).click();
  await expect(offerCards(page)).toHaveCount(2);
  await expect(offerCards(page).first()).toContainText("฿90");
});
