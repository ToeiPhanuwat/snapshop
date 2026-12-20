import { JetBrains_Mono } from "next/font/google";
import { prompt } from "@/lib/fonts";

const jetbrains = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-jetbrains" });

/** Redesigned admin pages, in the user site's dark and light themes. The older ones are in (plain). */
export default function ThemedAdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div
      className={`${prompt.variable} ${jetbrains.variable} mockup-shades flex flex-1 flex-col bg-slate-950 font-[family-name:var(--font-prompt),sans-serif] text-slate-100 [color-scheme:dark] light:bg-slate-100 light:text-slate-800 light:[color-scheme:light]`}
    >
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
    </div>
  );
}
