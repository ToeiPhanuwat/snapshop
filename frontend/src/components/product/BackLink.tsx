"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { opensElsewhere, wasOpenedFromList } from "@/lib/listReturn";

/** Back to the list as it was left; to the home page when this page was opened some other way. */
export function BackLink({ code }: { code: string }) {
  const router = useRouter();
  return (
    <Link
      href="/"
      aria-label="กลับไปสินค้าทั้งหมด"
      title="กลับไปสินค้าทั้งหมด"
      className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-100"
      onClick={(event) => {
        if (opensElsewhere(event) || !wasOpenedFromList(code)) return;
        event.preventDefault();
        router.back();
      }}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
    </Link>
  );
}
