import { expect, test } from "@playwright/test";
import {
  adminLogin,
  AQUA_GEL,
  AQUA_GEL_BOX,
  AQUA_GEL_SMALL,
  compareLink,
  COQ10,
  offerCards,
  TONER,
  TONER_BIG,
  TONER_SMALL,
} from "./support";

test.use({ httpCredentials: adminLogin() });

test.describe.configure({ mode: "serial" });

test("rule items wait off the site only when their name group has a single row", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: COQ10 })).toBeVisible();
  await expect(page.getByRole("heading", { name: TONER_SMALL })).toBeVisible();
  await expect(page.getByRole("heading", { name: TONER_BIG })).toBeVisible();
  await expect(page.getByRole("heading", { name: AQUA_GEL })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: AQUA_GEL_SMALL })).toHaveCount(0);
});

test("the admin merges the name groups into the rule group, and shoppers compare them under its name", async ({
  page,
}) => {
  await page.goto("/admin/rule-groups");
  const waiting = page.getByRole("region", { name: "รอ REVIEW" });
  const card = waiting.locator("form", { has: page.getByRole("heading", { name: AQUA_GEL }) });
  await expect(card.getByRole("group", { name: AQUA_GEL_SMALL })).toContainText("(1ชิ้น) Dr.PONG E2E Aqua Gel 10 g");
  await expect(card.getByRole("group", { name: AQUA_GEL_BOX })).toContainText("อยู่ในกลุ่ม R");
  const ticks = card.getByRole("checkbox");
  await expect(ticks).toHaveCount(2);
  for (const tick of await ticks.all()) {
    await expect(tick).toBeChecked();
  }
  // A rule group in one name group is never listed.
  await expect(page.getByRole("heading", { name: "E2E CoQ10" })).toHaveCount(0);

  // Hold the Server Action's answer for a moment, to see the button while it runs.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/admin/rule-groups", async (route) => {
    if (route.request().method() === "POST") {
      await held;
    }
    await route.continue();
  });
  await card.getByRole("button", { name: "ยืนยัน" }).click();
  await expect(card.getByRole("button", { name: "กำลังยืนยัน…" })).toBeDisabled();
  release();

  await expect(waiting.getByText("ไม่มีกลุ่ม R ที่รอตรวจ")).toBeVisible();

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
  const mergeable = page.getByRole("region", { name: "ยุบรวมได้" });
  const card = mergeable.locator("form", { has: page.getByRole("heading", { name: TONER }) });
  await expect(card).not.toContainText(/รอตรวจ \d+ รายการ/);
  await expect(card.getByRole("checkbox")).toHaveCount(2);
  await card.getByRole("button", { name: "ยืนยัน" }).click();
  await expect(mergeable.getByText("ไม่มีกลุ่ม R ที่ยุบรวมได้")).toBeVisible();

  await page.goto(oldLink);
  await expect(page).not.toHaveURL(oldLink);
  const all = offerCards(page);
  await expect(all).toHaveCount(4);
  await expect(all.first()).toContainText("฿190");
  await expect(all.last()).toContainText("฿350");
});

test("the group list shows the merge", async ({ page }) => {
  await page.goto("/admin/types");
  await page.getByLabel("ชื่อกลุ่ม").fill("aqua gel");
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
  await expect(names).toHaveText([AQUA_GEL, "E2E CoQ10", TONER]);
  await page.getByRole("columnheader", { name: "ชื่อกลุ่ม" }).getByRole("link").click();
  await expect(names).toHaveText([TONER, "E2E CoQ10", AQUA_GEL]);
  await expect(page).toHaveURL("/admin/types?kind=RULE&sort=NAME_DESC");
  await expect(page.getByRole("columnheader", { name: "ชื่อกลุ่ม" })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("row").filter({ hasText: AQUA_GEL }).getByRole("link", { name: /^PT/ }).click();
  await expect(page).toHaveURL(/\/admin\/products\?typeCode=PT/);
  const items = page.getByRole("rowgroup").filter({ has: page.getByRole("switch") });
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText(AQUA_GEL_SMALL);
  await expect(items.nth(1)).toContainText(AQUA_GEL_BOX);
});
