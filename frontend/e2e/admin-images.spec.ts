import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { adminLogin, card, dropFiles, SERUM } from "./support";

test.use({ httpCredentials: adminLogin() });

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

/** A folder on the disk: two of the items of SERUM, one unknown item and a file that is no picture. */
function pictureFolder(testInfo: TestInfo): string {
  const folder = testInfo.outputPath("pictures");
  mkdirSync(path.join(folder, "more"), { recursive: true });
  writeFileSync(path.join(folder, "900000000004.png"), PNG);
  writeFileSync(path.join(folder, "list.txt"), "x");
  writeFileSync(path.join(folder, "more", "900000000005.png"), PNG);
  writeFileSync(path.join(folder, "more", "900000000099.png"), PNG);
  return folder;
}

async function openPage(page: Page) {
  await page.goto("/admin/images");
  // The page itself turns this on: before that it would miss a drop, and the browser would open the files instead.
  await expect(page.getByLabel("เลือกโฟลเดอร์")).toHaveJSProperty("webkitdirectory", true);
}

test("the pictures of a dropped folder reach the shop page", async ({ page }, testInfo) => {
  await openPage(page);
  await dropFiles(page, page.getByRole("heading", { name: "นำเข้ารูปสินค้า" }), [pictureFolder(testInfo)]);

  await expect(page.getByText("เพิ่ม 3 รูปจากโฟลเดอร์ “pictures” แล้ว")).toBeVisible();
  await expect(page.getByText("ข้ามไฟล์ที่ไม่ใช่ JPG, PNG, WEBP 1 ไฟล์")).toBeVisible();
  const unknown = page.getByRole("listitem").filter({ has: page.getByLabel("รหัสสินค้าของ pictures/more/900000000099.png") });
  await expect(unknown).toContainText("ไม่พบรหัสนี้");
  await page.getByRole("button", { name: "นำเข้า 2 รูป" }).click();
  await expect(page.getByText("นำเข้าสำเร็จ 2 รูป")).toBeVisible();

  await page.goto("/");
  const picture = card(page, SERUM).getByRole("img");
  await expect(picture).toHaveAttribute("src", /^\/product-images\/90000000000[45]\?v=\d+$/);
  await expect(picture).toHaveJSProperty("naturalWidth", 1);
});

test("the new pictures still show after a visit to another page", async ({ page }, testInfo) => {
  await openPage(page);
  await dropFiles(page, page.getByRole("heading", { name: "นำเข้ารูปสินค้า" }), [pictureFolder(testInfo)]);
  await expect(page.getByRole("button", { name: "นำเข้า 2 รูป" })).toBeEnabled();

  await page.getByRole("link", { name: "Export รหัสไม่มีรูป" }).click();
  await expect(page).toHaveURL(/\/admin\/image-export$/);
  await page.getByRole("link", { name: "นำเข้ารูปสินค้า" }).click();
  await page.getByRole("button", { name: /^ต้องแก้/ }).click();
  await page.getByRole("button", { name: /^ทั้งหมด/ }).click();
  for (const name of ["900000000004.png", "more/900000000005.png", "more/900000000099.png"]) {
    await expect(page.getByAltText(`รูปใหม่ pictures/${name}`)).toHaveJSProperty("naturalWidth", 1);
  }
});

test("a folder chosen again would replace the pictures it brought before", async ({ page }, testInfo) => {
  await openPage(page);
  await page.getByLabel("เลือกโฟลเดอร์").setInputFiles(pictureFolder(testInfo));
  await expect(page.getByText("จะแทนรูปเดิม")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "นำเข้า 2 รูป" })).toBeEnabled();
});

test("a folder with more pictures than fit on a page is shown page by page", async ({ page }, testInfo) => {
  const folder = testInfo.outputPath("many");
  mkdirSync(folder);
  for (let i = 0; i < 60; i++) {
    writeFileSync(path.join(folder, `${900000001000 + i}.png`), PNG);
  }
  await openPage(page);
  await dropFiles(page, page.getByRole("heading", { name: "นำเข้ารูปสินค้า" }), [folder]);
  await expect(page.getByText("กำลังแสดง 1 - 50 จากทั้งหมด 60 รูป")).toBeVisible();

  await page.getByRole("button", { name: "หน้าถัดไป" }).click();
  await expect(page.getByText("กำลังแสดง 51 - 60 จากทั้งหมด 60 รูป")).toBeVisible();
  await expect(page.getByRole("heading", { name: "รายการรูป" })).toBeInViewport();
  await expect(page.getByAltText("รูปใหม่ many/900000001059.png")).toHaveJSProperty("naturalWidth", 1);
});
