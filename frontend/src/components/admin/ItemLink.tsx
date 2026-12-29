"use client";

import Link from "next/link";
import { PRODUCTS_PATH } from "@/lib/productFilters";
import { rememberList } from "@/lib/listReturn";
import { mutedText } from "./productLook";

/** An item's id in the product list, leading to everything stored about it. */
export function ItemLink({ itemId }: { itemId: number }) {
  return (
    <Link
      href={`${PRODUCTS_PATH}/${itemId}`}
      prefetch={false}
      title="ดูรายละเอียดทั้งหมด"
      onClick={() => rememberList(window.location.pathname + window.location.search, PRODUCTS_PATH)}
      className={`text-[11px] underline decoration-slate-600 underline-offset-2 hover:text-orange-400 light:decoration-slate-300 light:hover:text-orange-700 ${mutedText}`}
    >
      {itemId}
    </Link>
  );
}
