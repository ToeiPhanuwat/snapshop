"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { headerButton } from "@/components/ui/styles";
import { opensElsewhere, previousEntryIsList, rememberedList } from "@/lib/listReturn";

/** Back to the list as it was left; to the home page when this page was opened some other way. */
export function BackLink() {
  const router = useRouter();
  return (
    <Link
      href={rememberedList() ?? "/"}
      aria-label="กลับไปสินค้าทั้งหมด"
      title="กลับไปสินค้าทั้งหมด"
      className={headerButton}
      onClick={(event) => {
        if (opensElsewhere(event) || !previousEntryIsList()) return;
        event.preventDefault();
        router.back();
      }}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
    </Link>
  );
}
