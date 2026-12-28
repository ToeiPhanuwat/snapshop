import { expect, test, type Page } from "@playwright/test";
import { adminLogin } from "./support";

test.use({ httpCredentials: adminLogin() });

const menu = (page: Page) => page.getByRole("navigation", { name: "เมนูผู้ดูแล" });

test("on a wide screen the menu folds away and stays folded on the next page", async ({ page }) => {
  await page.goto("/admin/types");
  await expect(menu(page)).toBeVisible();
  await menu(page).getByRole("link", { name: "สินค้า", exact: true }).click();
  await expect(page).toHaveURL("/admin/products");
  await expect(menu(page).getByRole("link", { name: "สินค้า", exact: true })).toHaveAttribute("aria-current", "page");

  await page.getByRole("button", { name: "ซ่อน/แสดงเมนู" }).click();
  await expect(menu(page)).toBeHidden();
  await page.getByRole("link", { name: /^PT/ }).first().click();
  await expect(page).toHaveURL(/typeCode=/);
  await expect(menu(page)).toBeHidden();
  await page.getByRole("button", { name: "ซ่อน/แสดงเมนู" }).click();
  await expect(menu(page)).toBeVisible();
});

test("the overview says how much there is to review, as the menu does, and leads there", async ({ page }) => {
  await page.goto("/admin");
  await expect(menu(page).getByRole("link", { name: /^REVIEW กลุ่มตามกฎ\s*รอตรวจ 2$/ })).toBeVisible();
  const task = page.getByRole("region", { name: "งานที่ต้องทำ" }).getByRole("link", { name: /^REVIEW กลุ่มตามกฎ/ });
  await expect(task).toContainText("2 กลุ่ม");
  await task.click();
  await expect(page).toHaveURL("/admin/rule-groups?status=WAITING");
  await expect(page.getByRole("article")).toHaveCount(2);
});

test("on a phone the menu slides in and goes away once a page is chosen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin");
  await expect(menu(page)).toBeHidden();
  await page.getByRole("button", { name: "เปิดเมนู" }).click();
  await menu(page).getByRole("link", { name: "กลุ่ม", exact: true }).click();
  await expect(page).toHaveURL("/admin/types");
  await expect(menu(page)).toBeHidden();
});

test("the theme chosen in the bar holds on every admin page", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" }).click();
  await page.goto("/admin/image-export");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" })).toHaveCount(1);
});
