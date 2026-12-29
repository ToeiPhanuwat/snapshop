import { expect, test, type Page } from "@playwright/test";
import { addKeyword, adminLogin, compareLink, importItems, menuEntry, offerCards, type SampleItem } from "./support";

test.use({ httpCredentials: adminLogin() });

test.describe.configure({ mode: "serial" });

const NO1 = "E2E Cushion NO.01 15g";
const NO2 = "E2E Cushion NO.02 15g";

const card = (page: Page, name: string) => page.getByRole("article", { name });
test("new items put together with items of two groups wait, and the menu says how many", async ({ page }) => {
  await page.goto("/admin/import");
  await addKeyword(page, "cushion", "E2E Cushion");
  const others: SampleItem[] = [
    [6, "E2E Lip Tint 3g", 150, "E2E Lip Tint 3g"],
    [7, "E2E Primer 30ml", 180, "E2E Primer 30ml"],
  ];
  await importItems(page, [1, NO1, 100, NO1], [2, NO1, 110, NO1], [3, NO2, 125, NO2], ...others);

  await page.reload();
  await page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" }).selectOption("E2E Cushion");
  await importItems(page, [1, NO1, 100, NO1], [2, NO1, 110, NO1], [3, NO2, 125, NO1], [4, `${NO2} new`, 90, NO1], [5, `${NO1} new`, 95, NO1], ...others);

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
