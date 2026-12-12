import { Inter, Prompt } from "next/font/google";

const prompt = Prompt({ subsets: ["thai", "latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-prompt" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export default function HomeLayout({ children }: LayoutProps<"/">) {
  return (
    <div
      className={`${prompt.variable} ${inter.variable} flex min-h-screen flex-1 flex-col bg-slate-950 font-[family-name:var(--font-prompt),var(--font-inter),sans-serif] text-slate-100 [color-scheme:dark] light:bg-slate-50 light:text-slate-900 light:[color-scheme:light]`}
    >
      {children}
      <footer className="mt-12 border-t border-slate-800 px-4 py-8 text-slate-400 sm:px-6 lg:px-8 light:border-slate-200 light:text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center text-xs sm:flex-row sm:text-left">
          <p>
            คำชี้แจง Affiliate: ลิงก์ไปยังร้านค้าบางลิงก์เป็นลิงก์ Affiliate ราคาและจำนวนข้อเสนออาจเปลี่ยนแปลงตามโปรโมชันของแต่ละร้านค้า ·
            รูปสินค้าจาก Shopee
          </p>
          <p>© 2026 Curated Picks</p>
        </div>
      </footer>
    </div>
  );
}
