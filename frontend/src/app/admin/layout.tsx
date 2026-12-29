import { JetBrains_Mono } from "next/font/google";
import { Suspense } from "react";
import { AdminNoticeProvider } from "@/components/admin/AdminNotice";
import { AdminShell } from "@/components/admin/AdminShell";
import { MenuCount } from "@/components/admin/MenuCount";
import { prompt } from "@/lib/fonts";

const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-jetbrains" });

/** Each comes after the menu itself, which does not wait for it. */
const MENU_COUNTS = {
  "/admin/item-review": (
    <Suspense>
      <MenuCount of="items" />
    </Suspense>
  ),
  "/admin/rule-groups": (
    <Suspense>
      <MenuCount of="ruleGroups" />
    </Suspense>
  ),
  "/admin/image-review": (
    <Suspense>
      <MenuCount of="imageGroups" />
    </Suspense>
  ),
};

/** Every admin page, in the user site's dark and light themes. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div
      className={`${prompt.variable} ${jetbrains.variable} mockup-shades flex flex-1 flex-col bg-slate-950 font-[family-name:var(--font-prompt),sans-serif] text-slate-100 [color-scheme:dark] light:bg-slate-50 light:text-slate-800 light:[color-scheme:light]`}
    >
      <AdminNoticeProvider>
        <AdminShell counts={MENU_COUNTS}>{children}</AdminShell>
      </AdminNoticeProvider>
    </div>
  );
}
