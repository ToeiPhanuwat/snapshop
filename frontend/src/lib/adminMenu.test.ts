import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { ADMIN_MENU, menuItemOf } from "./adminMenu";

const currentLabel = (pathname: string) => menuItemOf(pathname)?.label;

describe("the admin menu", () => {
  test("names the page being shown", () => {
    expect(currentLabel("/admin")).toBe("ภาพรวม");
    expect(currentLabel("/admin/products")).toBe("สินค้า");
    expect(currentLabel("/admin/images")).toBe("นำเข้ารูปสินค้า");
    expect(currentLabel("/admin/feed")).toBe("ข้อมูลจาก feed");
    expect(currentLabel("/admin/item-review")).toBe("REVIEW กลุ่มสินค้า");
    expect(currentLabel("/admin/image-review")).toBe("REVIEW รูปสินค้า");
  });

  test("names the page of one item after the list it is in", () => {
    expect(currentLabel("/admin/products/40381629969")).toBe("สินค้า");
  });

  test("has no name for a page it does not list", () => {
    expect(currentLabel("/admin/nowhere")).toBeUndefined();
    expect(currentLabel("/admin/products-old")).toBeUndefined();
  });

  test("links only to pages that exist, each once", () => {
    const hrefs = ADMIN_MENU.flatMap((group) => group.items.map((item) => item.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toHaveLength(10);
    for (const href of hrefs) {
      expect(existsSync(path.join("src/app", href, "page.tsx")), href).toBe(true);
    }
  });
});
