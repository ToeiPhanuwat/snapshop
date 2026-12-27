import { expect, test, type Page } from "@playwright/test";
import {
  adminLogin,
  AQUA_GEL,
  AQUA_GEL_BOX,
  AQUA_GEL_SMALL,
  compareLink,
  COQ10,
  offerCards,
  PEEL,
  PEEL_BIG,
  PEEL_SMALL,
  TONER,
  TONER_BIG,
  TONER_SMALL,
} from "./support";

test.use({ httpCredentials: adminLogin() });

test.describe.configure({ mode: "serial" });

/** The card of one rule group on the review page. */
function reviewCard(page: Page, name: string) {
  return page.getByRole("article").filter({ has: page.getByRole("heading", { name, exact: true, level: 2 }) });
}

test("rule items wait off the site only when their name group has a single row", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: COQ10 })).toBeVisible();
  await expect(page.getByRole("heading", { name: TONER_SMALL })).toBeVisible();
  await expect(page.getByRole("heading", { name: TONER_BIG })).toBeVisible();
  await expect(page.getByRole("heading", { name: AQUA_GEL })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: AQUA_GEL_SMALL })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: PEEL_SMALL })).toHaveCount(0);
});

test("the review lists what waits first, and narrows by status, name and code", async ({ page }) => {
  await page.goto("/admin/rule-groups");
  // A rule group that equals its one name group (E2E CoQ10) passed by itself and is not listed.
  const names = page.getByRole("article").getByRole("heading", { level: 2 });
  await expect(names).toHaveText([AQUA_GEL, PEEL, TONER]);

  await page.getByRole("link", { name: /^ยุบรวมได้\s*1$/ }).click();
  await expect(page).toHaveURL("/admin/rule-groups?status=MERGEABLE");
  await expect(names).toHaveText([TONER]);
  await page.getByRole("button", { name: "ล้างค่าการค้นหา" }).click();
  await expect(names).toHaveCount(3);

  // By the name of a name group in it
  await page.getByRole("textbox", { name: "ชื่อกลุ่ม" }).fill("gel x6");
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();
  await expect(names).toHaveText([AQUA_GEL]);
  await expect(page.getByText("พบ 1 กลุ่ม")).toBeVisible();
});

test("the admin merges the name groups into the rule group, and shoppers compare them under its name", async ({
  page,
}) => {
  await page.goto("/admin/rule-groups");
  const card = reviewCard(page, AQUA_GEL);
  await expect(card.getByRole("group", { name: AQUA_GEL_SMALL })).toContainText("(1ชิ้น) Dr.PONG E2E Aqua Gel 10 g");
  const ticks = card.getByRole("checkbox");
  await expect(ticks).toHaveCount(2);
  for (const tick of await ticks.all()) {
    await expect(tick).toBeChecked();
  }

  await card.getByRole("button", { name: "รวม 2 กลุ่ม" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("listitem")).toContainText([AQUA_GEL_SMALL, AQUA_GEL_BOX]);
  await dialog.getByRole("button", { name: "กลับไปแก้" }).click();
  await expect(dialog).toBeHidden();

  // Hold the Server Action's answer for a moment, to see the card while it runs.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/admin/rule-groups", async (route) => {
    if (route.request().method() === "POST") {
      await held;
    }
    await route.continue();
  });
  await card.getByRole("button", { name: "รวม 2 กลุ่ม" }).click();
  await dialog.getByRole("button", { name: "รวมเลย" }).click();
  await expect(card.getByRole("button", { name: "กำลังยืนยัน…" })).toBeDisabled();
  await expect(ticks.first()).toBeDisabled();
  release();

  await expect(page.getByText(`${AQUA_GEL}: ยืนยันแล้ว รวม 2 กลุ่ม`)).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.goto("/");
  await compareLink(page, AQUA_GEL).click();
  const merged = offerCards(page);
  await expect(merged).toHaveCount(2);
  await expect(merged.nth(0)).toContainText(AQUA_GEL_SMALL);
  await expect(merged.nth(0)).toContainText("฿250");
  await expect(merged.nth(1)).toContainText(AQUA_GEL_BOX);
  await expect(merged.nth(1)).toContainText("฿1,200");
});

test("a rule group with nothing waiting can still be merged, and the old link leads to it", async ({ page }) => {
  await page.goto("/");
  await compareLink(page, TONER_SMALL).click();
  await expect(offerCards(page).first()).toContainText(TONER_SMALL);
  const oldLink = page.url();

  await page.goto("/admin/rule-groups");
  const card = reviewCard(page, TONER);
  await expect(card).not.toContainText("รอ REVIEW");
  await expect(card.getByRole("checkbox")).toHaveCount(2);
  await card.getByRole("button", { name: "รวม 2 กลุ่ม" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "รวมเลย" }).click();
  await expect(card).toHaveCount(0);

  await page.goto(oldLink);
  await expect(page).not.toHaveURL(oldLink);
  const all = offerCards(page);
  await expect(all).toHaveCount(4);
  await expect(all.first()).toContainText("฿190");
  await expect(all.last()).toContainText("฿350");
});

test("a waiting item moves to the similar group on the site, and keeps that group's name", async ({ page }) => {
  await page.goto("/admin/rule-groups");
  const card = reviewCard(page, PEEL);
  await expect(card.getByRole("group", { name: PEEL_SMALL })).toBeVisible();
  const similar = card.getByRole("region", { name: "กลุ่มชื่อคล้ายบนเว็บ" }).getByRole("listitem");
  await expect(similar).toHaveCount(1);
  await expect(similar).toContainText(PEEL_BIG);
  await expect(similar).toContainText("2 รายการ · ฿420.00 – ฿430.00");
  await similar.getByRole("button", { name: "ย้ายสินค้าไปกลุ่มนี้" }).click();

  // It still waits, now beside the items of the group it moved to.
  await expect(card.getByRole("group", { name: PEEL_BIG }).getByRole("listitem")).toHaveCount(3);
  await expect(card).toContainText("รอ REVIEW 1 รายการ");
  await expect(page.getByText("สินค้า 900000000018: ย้ายไป")).toBeVisible();

  await expect(card.getByRole("radio", { name: new RegExp(`^${PEEL_BIG}`) })).toBeChecked();
  await card.getByRole("button", { name: "ยืนยันให้ขึ้นเว็บ" }).click();
  await expect(page.getByText("ไม่มีกลุ่มที่รอ REVIEW หรือยุบรวมได้")).toBeVisible();

  await page.goto("/");
  await compareLink(page, PEEL_BIG).click();
  await expect(offerCards(page)).toHaveCount(3);
  await expect(offerCards(page).first()).toContainText("฿240");
});

test("the group list shows the merge", async ({ page }) => {
  await page.goto("/admin/types");
  await page.getByRole("textbox", { name: "ชื่อกลุ่ม" }).fill("aqua gel");
  await page.getByRole("button", { name: "ค้นหา", exact: true }).click();
  await expect(page).toHaveURL("/admin/types?name=aqua+gel");
  await expect(page.getByText("พบ 3 กลุ่ม")).toBeVisible();
  await page.getByRole("link", { name: /^รวมเข้ากลุ่มอื่นแล้ว/ }).click();
  await expect(page.getByText("พบ 2 กลุ่ม")).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: AQUA_GEL_BOX })).toContainText(/กลุ่มตามชื่อ.*รวมเข้า PT/);
});

test("the headings sort the group list, and the code of a rule group leads to its items", async ({ page }) => {
  await page.goto("/admin/types?kind=RULE");
  const names = page.getByRole("row").getByRole("paragraph");
  await expect(names).toHaveText([AQUA_GEL, "E2E CoQ10", PEEL, TONER]);
  await page.getByRole("columnheader", { name: "ชื่อกลุ่ม" }).getByRole("link").click();
  await expect(names).toHaveText([TONER, PEEL, "E2E CoQ10", AQUA_GEL]);
  await expect(page).toHaveURL("/admin/types?kind=RULE&sort=NAME_DESC");
  await expect(page.getByRole("columnheader", { name: "ชื่อกลุ่ม" })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("row").filter({ hasText: AQUA_GEL }).getByRole("link", { name: /^PT/ }).click();
  await expect(page).toHaveURL(/\/admin\/products\?typeCode=PT/);
  const items = page.getByRole("rowgroup").filter({ has: page.getByRole("switch") });
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText(AQUA_GEL_SMALL);
  await expect(items.nth(1)).toContainText(AQUA_GEL_BOX);
});
