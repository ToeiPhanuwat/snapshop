import { expect, test } from "@playwright/test";
import { card, compareLink, offerCards, SERUM, SUNSCREEN } from "./support";

test("the home page offers a comparison for products with several offers", async ({ page }) => {
  await page.goto("/");
  await expect(compareLink(page, SUNSCREEN)).toBeVisible();
  await expect(compareLink(page, SERUM)).toBeVisible();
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
  // The abbreviated price ("1.0พัน") is hidden until the feed gives the real one.
  const offers = offerCards(page);
  await expect(offers).toHaveCount(2);
  // The offers are all there is: no summary of the group above them.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(page.getByText("ช่วงราคา")).toHaveCount(0);
  await expect(offers.nth(0)).toContainText("E2E Shop Alpha");
  await expect(offers.nth(0)).toContainText("฿450");
  await expect(offers.nth(0)).toContainText("ราคาถูกที่สุด");
  await expect(offers.nth(1)).toContainText("E2E Shop Delta");
  await expect(offers.nth(0).getByRole("link", { name: "ไปที่ร้านค้า", exact: true })).toHaveAttribute(
    "href",
    /e2e4|900000000004/,
  );
});

test("the way back from a comparison keeps the list as it was filtered and scrolled", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await page.goto("/?offers=2");
  const link = compareLink(page, SERUM);
  await link.scrollIntoViewIfNeeded();
  // Read at the click itself: Playwright may first scroll the link out from under the sticky header.
  await page.evaluate(() =>
    document.addEventListener("click", () => sessionStorage.setItem("clickedAt", String(window.scrollY)), true),
  );
  await link.click();
  const scrolled = Number(await page.evaluate(() => sessionStorage.getItem("clickedAt")));
  expect(scrolled).toBeGreaterThan(0);
  await expect(offerCards(page)).toHaveCount(2);

  await page.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" }).click();
  await expect(page).toHaveURL(/\/\?offers=2$/);
  await expect(card(page, SERUM)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrolled);
});

test("the way back never leaves the site, even after going back and forth in history", async ({ page }) => {
  await page.goto("/");
  const address = await compareLink(page, SERUM).getAttribute("href");

  // Opened directly (as from a shared link), then opened again from the list, then the browser's own Back twice.
  await page.goto("about:blank");
  await page.goto(address!);
  await page.getByRole("link", { name: /^Curated Picks/ }).click();
  await compareLink(page, SERUM).click();
  await expect(offerCards(page)).toHaveCount(2);
  await page.goBack();
  await expect(card(page, SERUM)).toBeVisible();
  await page.goBack();
  await expect(offerCards(page)).toHaveCount(2);

  await page.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" }).click();
  await expect(card(page, SERUM)).toBeVisible();
});

test("an unknown product code shows the not-found page", async ({ page }) => {
  await page.goto("/types/PT999999");
  await expect(page.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
});
