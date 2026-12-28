"use client";

import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { IconTile } from "./IconTile";
import { outlineButton, panel } from "./productLook";

/** What a part of a page shows instead of itself when its data cannot be read. */
export function PartFailed({ title }: { title: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <section className={panel}>
      <h2 className="border-b border-slate-800 px-4 py-3 text-sm font-semibold light:border-slate-100">{title}</h2>
      <div role="alert" className="flex flex-wrap items-center gap-3 p-4">
        <IconTile icon={CircleAlert} tone="rose" />
        <p className="min-w-0 flex-1 text-sm">อ่านส่วนนี้ไม่ได้ในตอนนี้ ส่วนอื่นใช้ได้ตามปกติ</p>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
          className={`h-9 px-4 text-sm ${outlineButton}`}
        >
          ลองใหม่
        </button>
      </div>
    </section>
  );
}
