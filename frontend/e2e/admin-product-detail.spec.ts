import { expect, test } from "@playwright/test";
import { adminLogin } from "./support";

test.use({ httpCredentials: adminLogin() });

/** The second sunscreen offer of the sample file: 349 baht, 85 sold, commission 5% = 17.45 baht. */
const ITEM = "900000000002";

test("from the filtered list the admin opens an item, takes it off sale, and finds the list as it was left", async ({ page }) => {
  await page.goto("/admin/products?shop=beta");
  const row = page.getByRole("rowgroup").filter({ hasText: ITEM });
  await row.getByRole("link", { name: ITEM }).click();
  await expect(page).toHaveURL(`/admin/products/${ITEM}`);
  const item = page.getByRole("region", { name: /^Dr\.PONG E2E Sunscreen SPF50/ });
  await expect(item.getByText("ปกติ", { exact: true })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "เมนูผู้ดูแล" });
  await expect(menu.getByRole("link", { name: "สินค้า", exact: true })).toHaveAttribute("aria-current", "page");

  const sales = page.getByRole("region", { name: "ราคาและยอดขาย" });
  await expect(sales).toContainText("฿349.00");
  await expect(sales).toContainText("5%");
  await expect(sales).toContainText("฿17.45");
  await expect(page.getByRole("region", { name: "การนำเข้า" })).toContainText("e2e-import.csv");
  await expect(page.getByRole("region", { name: "ประวัติราคา" }).getByRole("listitem")).toHaveCount(1);

  const sale = item.getByRole("switch", { name: "เปิดขาย" });
  await sale.click();
  await expect(sale).not.toBeChecked();
  await expect(item.getByText("ไม่ขึ้นเว็บ", { exact: true })).toBeVisible();
  await expect(item.getByText("เลิกขาย", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "กลับไปตารางสินค้า" }).click();
  await expect(page).toHaveURL("/admin/products?shop=beta");
  await expect(row.getByText("ไม่ขึ้นเว็บ", { exact: true })).toBeVisible();
  await expect(row.getByText("เลิกขาย", { exact: true })).toBeVisible();

  await row.getByRole("switch", { name: "เปิดขาย" }).click();
  await expect(row.getByText("ปกติ", { exact: true })).toBeVisible();
  await expect(row.getByText("ไม่ขึ้นเว็บ", { exact: true })).toHaveCount(0);
});

for (const id of ["999", "abc"]) {
  test(`the address of an item that does not exist (${id}) says so inside the admin pages`, async ({ page }) => {
    await page.goto(`/admin/products/${id}`);
    await expect(page.getByText(/^ไม่พบสินค้านี้/)).toBeVisible();
    await page.getByRole("link", { name: "กลับไปตารางสินค้า" }).click();
    await expect(page).toHaveURL("/admin/products");
  });
}
