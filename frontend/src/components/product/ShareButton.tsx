"use client";

import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";

const MESSAGE_MS = 2800;

/** Copies a link to this product type on our own site, and says whether it worked. */
export function ShareButton({ code, name }: { code: string; name: string }) {
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  async function share() {
    setCopying(true);
    setMessage("");
    try {
      await navigator.clipboard.writeText(
        `แนะนำสินค้า: ${name} ดูข้อเสนอราคาดีที่สุดได้ที่ ${window.location.origin}/types/${code}`,
      );
      setMessage("คัดลอกลิงก์แนะนำสินค้าเรียบร้อยแล้ว!");
    } catch {
      setMessage("ไม่สามารถคัดลอกลิงก์ได้");
    }
    setCopying(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        disabled={copying}
        aria-label="แชร์สินค้านี้"
        title="แชร์สินค้านี้"
        className="cursor-pointer rounded-xl bg-slate-800 p-2.5 text-slate-300 transition hover:bg-slate-700 disabled:cursor-default disabled:opacity-50 light:bg-slate-100 light:text-slate-600 light:hover:bg-slate-200"
      >
        <Share2 className="size-4" aria-hidden="true" />
      </button>
      <span
        role="status"
        className="pointer-events-none fixed bottom-5 right-5 z-50 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl empty:hidden sm:text-sm"
      >
        {message}
      </span>
    </>
  );
}
