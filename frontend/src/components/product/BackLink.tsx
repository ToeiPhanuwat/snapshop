"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { headerButton } from "@/components/ui/styles";
import { useReturnToList } from "@/lib/useReturnToList";

/** Back to the list as it was left; to the home page when this page was opened some other way. */
export function BackLink() {
  return (
    <Link {...useReturnToList("/")} aria-label="กลับไปสินค้าทั้งหมด" title="กลับไปสินค้าทั้งหมด" className={headerButton}>
      <ArrowLeft className="size-4" aria-hidden="true" />
    </Link>
  );
}
