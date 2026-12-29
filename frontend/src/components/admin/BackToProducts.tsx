"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PRODUCTS_PATH } from "@/lib/productFilters";
import { useReturnToList } from "@/lib/useReturnToList";
import { mutedText } from "./productLook";

/** Back to the product list as it was filtered; to the whole list when the page was opened some other way. */
export function BackToProducts() {
  return (
    <Link
      {...useReturnToList(PRODUCTS_PATH)}
      className={`inline-flex items-center gap-1.5 text-sm hover:text-orange-400 light:hover:text-orange-700 ${mutedText}`}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      กลับไปตารางสินค้า
    </Link>
  );
}
