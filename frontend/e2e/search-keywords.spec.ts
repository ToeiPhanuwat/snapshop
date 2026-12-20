import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { adminLogin, card, sampleFile, SERUM, SUNSCREEN } from "./support";

test.use({ httpCredentials: adminLogin() });

const LOTION = "Eucerin E2E Lotion";
const LOTION_ID = "900000000101";

/** One item the sample file already brought under Dr. PONG, and one of its own. */
function eucerinFile() {
  const [header, sunscreen] = readFileSync(sampleFile, "utf8").split(/\r?\n/);
  const lotion = `${LOTION_ID},,${LOTION},410,1,E2E Shop Alpha,5%,฿20.50,https://shopee.co.th/product/700000001/${LOTION_ID},https://s.shopee.co.th/e2e101,E001,${LOTION},,`;
  return { name: "eucerin.csv", mimeType: "text/csv", buffer: Buffer.from([header, sunscreen, lotion, ""].join("\n")) };
}

// Runs last: it adds a brand that the other files' tests do not know about.
test("a second brand is added, imported beside the first, found on the site and exported", async ({ page }) => {
  await page.goto("/admin/import");
  await page.getByText("เพิ่มคำค้นใหม่").click();
  await page.getByLabel(/^รหัส/).fill("eucerin");
  await page.getByLabel(/^ชื่อที่แสดง/).fill("Eucerin");
  await page.getByRole("button", { name: "เพิ่มคำค้น" }).click();
  await expect(page.getByText("เพิ่ม Eucerin แล้ว")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" })).toHaveValue("EUCERIN");

  await page.getByLabel(/ไฟล์ CSV/).setInputFiles(eucerinFile());
  await page.getByRole("button", { name: "ดูพรีวิว" }).click();
  await expect(page.getByText("ข้าม (อยู่กับคำค้นอื่นแล้ว) (1)")).toBeVisible();
  await expect(page.getByText(/^900000000001 .* — อยู่กับ Dr\. PONG$/)).toBeVisible();
  await expect(page.getByText("จะถูกซ่อน", { exact: true }).locator("+ dd")).toHaveText("0");
  await page.getByRole("button", { name: "นำเข้าไฟล์นี้" }).click();
  await expect(page.getByText("นำเข้าสำเร็จ")).toBeVisible();

  await page.goto("/");
  await expect(card(page, SUNSCREEN)).toBeVisible();
  await page.getByRole("button", { name: "Eucerin", exact: true }).click();
  await expect(page).toHaveURL(/\?brand=EUCERIN$/);
  await expect(card(page, LOTION)).toContainText("สกินแคร์และความงาม");
  await expect(card(page, SERUM)).toHaveCount(0);
  await page.getByRole("button", { name: "สกินแคร์และความงาม" }).click();
  await expect(page).toHaveURL(/\?category=BEAUTY$/);
  await expect(card(page, SERUM)).toBeVisible();
  await expect(card(page, LOTION)).toBeVisible();

  await page.goto("/admin/image-export");
  await page.getByRole("combobox", { name: /แบรนด์สินค้า/ }).selectOption("Eucerin");
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: "ดาวน์โหลดไฟล์ JSON (1 รายการ)" }).click();
  const file = await started;
  expect(file.suggestedFilename()).toBe("missing-images-by-brand.json");
  expect(JSON.parse(readFileSync(await file.path(), "utf8"))).toEqual([LOTION_ID]);
});
