import type { Metadata } from "next";
import { SITE_NAME } from "@/components/ui/Brand";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${SITE_NAME} เปรียบเทียบราคา`, template: `%s · ${SITE_NAME}` },
  description: "เปรียบเทียบราคาสินค้าชนิดเดียวกันจากหลายร้านบน Shopee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
