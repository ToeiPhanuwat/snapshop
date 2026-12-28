import { expect, test } from "@playwright/test";
import { adminLogin, card, dropFiles, NIGHT_CREAM, sampleFile, SERUM } from "./support";

test.use({ httpCredentials: adminLogin() });

// Runs first (project "seed"): every other test reads the data this import writes.
test("the admin previews the sample file, imports it and sees what changed", async ({ page }) => {
  await page.goto("/admin/import");
  await page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" }).selectOption("Dr. PONG");
  await page.getByLabel(/ไฟล์ CSV/).setInputFiles(sampleFile);
  await expect(page.getByText("รอเช็คกับ feed").locator("+ dd")).toHaveText("18");
  // Only a preview so far: nothing is in the import history.
  await expect(page.getByRole("cell", { name: "e2e-import.csv" })).toHaveCount(0);

  // Hold the Server Action's answer for a moment, to see the button while the import runs.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/admin/import", async (route) => {
    if (route.request().method() === "POST") {
      await held;
    }
    await route.continue();
  });

  const button = page.getByRole("button", { name: /นำเข้า/ });
  await button.click();
  await expect(button).toBeDisabled();
  await expect(button).toHaveText("กำลังนำเข้า…");
  release();

  await expect(page.getByText("นำเข้าสำเร็จ")).toBeVisible();
  await expect(page.getByText("แถวในไฟล์").locator("+ dd")).toHaveText("18");
  await expect(page.getByText("รายการใหม่").locator("+ dd")).toHaveText("18");
  await expect(page.getByText("กลุ่มใหม่").locator("+ dd")).toHaveText("10");
  // The next file may be of another brand, so its keyword is asked for again.
  await expect(page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" })).toHaveValue("");
  await expect(page.getByRole("button", { name: "ดูพรีวิว" })).toBeDisabled();
  await expect(page.getByRole("row", { name: /e2e-import\.csv/ })).toContainText("Dr. PONG");

  await page.getByRole("link", { name: "มี 18 รายการรอข้อมูลจาก feed — ไปเช็คข้อมูล →" }).click();
  await expect(page).toHaveURL("/admin/feed");
  await expect(page.getByRole("heading", { name: "ข้อมูลจาก feed" })).toBeVisible();
});

test("the same file dropped on the page shows that nothing would change, and cancelling leaves it at that", async ({ page }) => {
  await page.goto("/admin/import");
  await page.getByRole("combobox", { name: "คำค้นของไฟล์นี้" }).selectOption("Dr. PONG");
  // On the import history, far from the box: the page has to take the file before the browser opens it.
  await dropFiles(page, page.getByRole("heading", { name: "ประวัติการนำเข้า" }), [sampleFile]);
  await expect(page.getByText("ราคาเท่าเดิม").locator("+ dd")).toHaveText("18");
  await expect(page.getByText("รอ REVIEW กลุ่มตามกฎ").locator("+ dd")).toHaveText("0");
  await page.getByRole("button", { name: "ยกเลิก" }).click();
  await expect(page.getByText("ราคาเท่าเดิม")).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "e2e-import.csv" })).toHaveCount(1);
});

test("the item whose price is abbreviated waits for the feed price", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("region", { name: "บนเว็บตอนนี้" }).getByRole("link", { name: /^รอราคาจากฟีด\s*1$/ }).click();
  await expect(page).toHaveURL("/admin/products?status=PRICE_PENDING");
  const pending = page.getByRole("rowgroup").filter({ has: page.getByRole("switch") });
  await expect(pending).toHaveCount(1);
  await expect(pending).toContainText(`${SERUM} ขวดใหญ่`);
  await expect(pending.getByText("รอราคาจากฟีด", { exact: true })).toBeVisible();
});

// Checked here, on the freshly imported data: a later test moves this item into another group.
test("a product with one offer leads straight to the shop", async ({ page }) => {
  await page.goto("/");
  const single = card(page, NIGHT_CREAM);
  await expect(single.getByRole("link", { name: "ไปที่ร้าน", exact: true })).toHaveAttribute("href", /e2e7|900000000007/);
  await expect(single).not.toContainText("พร้อมเปรียบเทียบ");

  await page.getByRole("combobox", { name: "กรองตามจำนวนข้อเสนอ" }).selectOption("2");
  await expect(page).toHaveURL(/\?offers=2$/);
  await expect(card(page, NIGHT_CREAM)).toHaveCount(0);
  await expect(card(page, SERUM)).toBeVisible();
});
