"use client";

import { Share2 } from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";

/** Copies a link to this product type on our own site, and says whether it worked. */
export function ShareButton({ code, name }: { code: string; name: string }) {
  return (
    <CopyButton
      text={() => `แนะนำสินค้า: ${name} ดูข้อเสนอราคาดีที่สุดได้ที่ ${window.location.origin}/types/${code}`}
      label="แชร์สินค้านี้"
      copied="คัดลอกลิงก์แนะนำสินค้าเรียบร้อยแล้ว!"
      className="cursor-pointer rounded-xl bg-slate-800 p-2.5 text-slate-300 transition hover:bg-slate-700 disabled:cursor-default disabled:opacity-50 light:bg-slate-100 light:text-slate-600 light:hover:bg-slate-200"
    >
      <Share2 className="size-4" aria-hidden="true" />
    </CopyButton>
  );
}
