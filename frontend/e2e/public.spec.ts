import { expect, test } from "@playwright/test";
import { card, compareLink, NIGHT_CREAM, SERUM, SUNSCREEN } from "./support";

test("the home page lists every product, and compares only those with two or more offers", async ({ page }) => {
  await page.goto("/");
  await expect(compareLink(page, SUNSCREEN)).toBeVisible();
  await expect(compareLink(page, SERUM)).toBeVisible();

  // One offer only: straight to the shop, nothing to compare.
  const single = card(page, NIGHT_CREAM);
  await expect(single.getByRole("link", { name: "ไปที่ร้าน", exact: true })).toHaveAttribute("href", /e2e7|900000000007/);
  await expect(single).not.toContainText("พร้อมเปรียบเทียบ");
});

test("the search and the filters narrow the list, and the reset brings it back", async ({ page }) => {
  await page.goto("/");
  await expect(card(page, SERUM)).toBeVisible();
  const search = page.getByRole("searchbox");
  // Text typed before the page is interactive is not noticed, so type again until it is.
  await expect(async () => {
    await search.fill("");
    await search.fill("Vitamin C");
    await expect(page).toHaveURL(/\?q=Vitamin\+C/, { timeout: 2000 });
  }).toPass();
  await expect(card(page, SERUM)).toBeVisible();
  await expect(card(page, SUNSCREEN)).toHaveCount(0);

  await search.fill("ไม่มีสินค้านี้แน่นอน");
  await expect(page.getByRole("heading", { name: "ไม่พบสินค้าที่ตรงกับเงื่อนไข" })).toBeVisible();
  await page.getByRole("button", { name: "รีเซ็ตตัวกรองทั้งหมด" }).click();
  await expect(card(page, SUNSCREEN)).toBeVisible();
  await expect(search).toHaveValue("");

  await page.getByRole("combobox", { name: "กรองตามจำนวนข้อเสนอ" }).selectOption("2");
  await expect(page).toHaveURL(/\?offers=2$/);
  await expect(card(page, NIGHT_CREAM)).toHaveCount(0);
  await expect(card(page, SERUM)).toBeVisible();
});

test("the light theme is remembered after a reload", async ({ page }) => {
  await page.goto("/");
  await expect(card(page, SERUM)).toBeVisible();
  const toggle = page.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" });
  await expect(async () => {
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light", { timeout: 1000 });
  }).toPass();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("a product page compares the shops' prices, cheapest first", async ({ page }) => {
  await page.goto("/");
  await compareLink(page, SERUM).click();

  await expect(page).toHaveURL(/\/types\/PT\d{6}$/);
  await expect(page.getByRole("heading", { level: 1, name: SERUM })).toBeVisible();
  // The abbreviated price ("1.0พัน") is hidden until the feed gives the real one.
  await expect(page.getByText("2 ร้าน · ฿450.00 – ฿490.00")).toBeVisible();
  const offers = page.getByRole("listitem");
  await expect(offers).toHaveCount(2);
  await expect(offers.nth(0)).toContainText("E2E Shop Alpha");
  await expect(offers.nth(0)).toContainText("฿450.00");
  await expect(offers.nth(1)).toContainText("E2E Shop Delta");
  await expect(offers.nth(0).getByRole("link", { name: "ไปที่ร้าน" })).toHaveAttribute(
    "href",
    /e2e4|900000000004/,
  );
});

test("an unknown product code shows the not-found page", async ({ page }) => {
  await page.goto("/types/PT999999");
  await expect(page.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
});
