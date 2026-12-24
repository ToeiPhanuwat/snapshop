"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { outlineButton } from "./productLook";

/** Reads the page's data from our own database again; it does not ask Shopee for anything. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 text-sm ${outlineButton}`}
    >
      <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
      รีเฟรชข้อมูล
    </button>
  );
}
