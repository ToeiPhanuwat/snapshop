import { expect, test, type Page } from "@playwright/test";
import { addKeyword, adminLogin, compareLink, importItems, menuEntry, offerCards } from "./support";

test.use({ httpCredentials: adminLogin() });

test.describe.configure({ mode: "serial" });

const NO1 = "E2E Shared Cream NO.01 15g";
const NO2 = "E2E Shared Cream NO.02 15g";
/** The branch the picture is uploaded for: "E2E Shop 101". */
const OWNER = "900000000301";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const card = (page: Page) => page.getByRole("article", { name: NO1 });
const shop = (page: Page, id: number) => card(page).getByRole("checkbox", { name: `E2E Shop ${id} 900000000${200 + id}` });

async function choosePicture(page: Page) {
  await page.goto("/admin/images");
  await page.getByLabel("เลือกรูป").setInputFiles({ name: `${OWNER}.png`, mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("button", { name: "นำเข้า 1 รูป" })).toBeEnabled();
}

async function uploadPicture(page: Page) {
  await page.getByRole("button", { name: "นำเข้า 1 รูป" }).click();
  await expect(page.getByText("นำเข้าสำเร็จ 1 รูป")).toBeVisible();
}

/** The picture beside each offer of the group, cheapest first; null where the page says that there is none. */
async function picturesOnTheSite(page: Page, name: string, offers: number) {
  await page.goto("/?brand=SHARED");
  await compareLink(page, name).click();
  await expect(offerCards(page)).toHaveCount(offers);
  return Promise.all(
    (await offerCards(page).all()).map(async (offer) => {
      const picture = offer.getByRole("img");
      return (await picture.count()) > 0 ? picture.first().getAttribute("src") : null;
    }),
  );
}

test("one uploaded picture is offered to every branch that sells the same product", async ({ page }) => {
  await page.goto("/admin/import");
  await addKeyword(page, "shared", "E2E Shared");
  await importItems(
    page,
    [101, NO1, 100, NO1],
    [102, NO1, 110, NO1],
    [103, NO1, 120, NO1],
    [104, NO1, 130, NO1],
    [105, NO2, 100, NO2],
    [106, NO2, 110, NO2],
  );
  await choosePicture(page);
  await uploadPicture(page);

  await menuEntry(page, /^REVIEW รูปสินค้า\s*รอตรวจ 1$/).click();
  await expect(page).toHaveURL("/admin/image-review");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(card(page).getByAltText("รูปที่จะใช้")).toHaveJSProperty("naturalWidth", 1);
  for (const id of [102, 103, 104]) {
    await expect(shop(page, id)).toBeChecked();
  }
});

test("the confirmed branches show the picture, the one taken out and other products do not", async ({ page }) => {
  await page.goto("/admin/image-review");
  await shop(page, 104).uncheck();
  await card(page).getByRole("button", { name: "ใช้รูปนี้กับ 2 รายการ" }).click();
  await expect(page.getByText(`${NO1}: ใช้รูปนี้กับ 2 รายการแล้ว`)).toBeVisible();
  await expect(card(page).getByText("ใช้รูปนี้อยู่")).toHaveCount(2);
  await expect(shop(page, 104)).not.toBeChecked();

  const picture = `/product-images/${OWNER}?v=1`;
  expect(await picturesOnTheSite(page, NO1, 4)).toEqual([picture, picture, picture, null]);
  expect(await picturesOnTheSite(page, NO2, 2)).toEqual([null, null]);
});

test("replacing the picture warns first, and sends the branches that used it back to review", async ({ page }) => {
  await choosePicture(page);
  await expect(page.getByText("จะแทนรูปเดิม อีก 2 รายการที่ใช้รูปนี้จะไม่มีรูปจนกว่าจะ REVIEW ใหม่")).toBeVisible();
  await uploadPicture(page);

  await page.goto("/admin/image-review");
  await expect(card(page).getByText("ยังไม่มีรูป 3 รายการ")).toBeVisible();
  expect(await picturesOnTheSite(page, NO1, 4)).toEqual([`/product-images/${OWNER}?v=2`, null, null, null]);

  await page.goto("/admin/image-review");
  await card(page).getByRole("button", { name: "ใช้รูปนี้กับ 3 รายการ" }).click();
  await expect(page.getByText("ไม่มีรูปที่รอ REVIEW")).toBeVisible();
  await expect(menuEntry(page, "REVIEW รูปสินค้า")).not.toContainText("รอตรวจ");
});
