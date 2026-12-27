import { JetBrains_Mono } from "next/font/google";
import { AdminNoticeProvider } from "@/components/admin/AdminNotice";
import { AdminShell } from "@/components/admin/AdminShell";
import { prompt } from "@/lib/fonts";

const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-jetbrains" });

/** Every admin page, in the user site's dark and light themes. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div
      className={`${prompt.variable} ${jetbrains.variable} mockup-shades flex flex-1 flex-col bg-slate-950 font-[family-name:var(--font-prompt),sans-serif] text-slate-100 [color-scheme:dark] light:bg-slate-50 light:text-slate-800 light:[color-scheme:light]`}
    >
      <AdminNoticeProvider>
        <AdminShell>{children}</AdminShell>
      </AdminNoticeProvider>
    </div>
  );
}
