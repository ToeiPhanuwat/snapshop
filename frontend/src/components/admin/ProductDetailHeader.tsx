"use client";

import { ExternalLink, FolderInput } from "lucide-react";
import { useId } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import { picturePlaceholder } from "@/components/ui/styles";
import type { AdminProduct } from "@/types/api";
import { DecisionDetails, hasDetails, PassReview, useItemDecisions } from "./ItemDecisions";
import { ItemStatus } from "./ItemStatus";
import { mutedText, outlineButton, panel } from "./productLook";
import { SaleSwitch } from "./SaleSwitch";

const wideButton = `inline-flex h-9 items-center gap-2 whitespace-nowrap px-4 text-sm ${outlineButton}`;

/** What the item is, whether shoppers see it, and the same decisions about it as in the product list. */
export function ProductDetailHeader({ product }: { product: AdminProduct }) {
  const headingId = useId();
  const decisions = useItemDecisions(product);
  const { onSale, busy, moveOpen, toggleMove, saleForm } = decisions;
  return (
    <section aria-labelledby={headingId} className={panel}>
      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        <div className="size-36 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-white light:border-slate-200">
          <ProductImage src={product.imageUrl} alt={product.displayName} placeholderClassName={picturePlaceholder} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className={`font-[family-name:var(--font-jetbrains),monospace] text-xs ${mutedText}`}>{product.itemId}</p>
          <h1 id={headingId} className="break-words text-lg font-semibold leading-snug">
            {product.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <ItemStatus status={product.status} onUserSite={product.onUserSite} />
            {product.onUserSite ? <span className={`text-xs ${mutedText}`}>แสดงบนเว็บ</span> : null}
            <PassReview decisions={decisions} />
          </div>
        </div>
      </div>
      <div className="space-y-3 border-t border-slate-800 px-4 py-3 light:border-slate-100">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-1 flex items-center gap-2 text-sm">
            <SaleSwitch itemId={product.itemId} onSale={onSale} disabled={busy} form={saleForm} />
            <span aria-hidden="true">เปิดขาย</span>
          </div>
          <button type="button" onClick={toggleMove} disabled={!onSale} aria-expanded={moveOpen} className={wideButton}>
            <FolderInput className="size-4" aria-hidden="true" />
            ย้ายกลุ่ม
          </button>
          <a href={product.link} target="_blank" rel="noopener noreferrer" className={wideButton}>
            <ExternalLink className="size-4" aria-hidden="true" />
            เปิดลิงก์ Shopee
          </a>
        </div>
        {hasDetails(decisions) ? <DecisionDetails decisions={decisions} /> : null}
      </div>
    </section>
  );
}
