import { Boxes, FileUp, ImageIcon, ImageOff, Images, LayoutDashboard, ListChecks, Package, PackageSearch, Rss, type LucideIcon } from "lucide-react";

export type AdminMenuItem = { href: string; label: string; icon: LucideIcon };

/** Every admin page, in the order and groups of the sidebar. A page's label is also its name in the top bar. */
export const ADMIN_MENU: { title: string; items: AdminMenuItem[] }[] = [
  { title: "ภาพรวม", items: [{ href: "/admin", label: "ภาพรวม", icon: LayoutDashboard }] },
  {
    title: "สินค้า",
    items: [
      { href: "/admin/products", label: "สินค้า", icon: Package },
      { href: "/admin/types", label: "กลุ่ม", icon: Boxes },
      { href: "/admin/item-review", label: "REVIEW กลุ่มสินค้า", icon: PackageSearch },
      { href: "/admin/rule-groups", label: "REVIEW กลุ่มตามกฎ", icon: ListChecks },
    ],
  },
  {
    title: "นำเข้า & รูปภาพ",
    items: [
      { href: "/admin/import", label: "นำเข้าไฟล์", icon: FileUp },
      { href: "/admin/feed", label: "ข้อมูลจาก feed", icon: Rss },
      { href: "/admin/images", label: "นำเข้ารูปสินค้า", icon: ImageIcon },
      { href: "/admin/image-review", label: "REVIEW รูปสินค้า", icon: Images },
      { href: "/admin/image-export", label: "Export รหัสไม่มีรูป", icon: ImageOff },
    ],
  },
];

/** The entry a page belongs to: its own or, for the page of one item, that of the list the item is in. */
export function menuItemOf(pathname: string): AdminMenuItem | undefined {
  const items = ADMIN_MENU.flatMap((group) => group.items);
  return items.find(({ href }) => href === pathname) ?? items.find(({ href }) => href !== "/admin" && pathname.startsWith(`${href}/`));
}
