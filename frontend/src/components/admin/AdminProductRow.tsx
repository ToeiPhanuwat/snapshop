"use client";

import { Copy, ExternalLink, FolderInput } from "lucide-react";
import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import { SHOP_TYPE_LABEL } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import type { AdminProduct } from "@/types/api";
import { DecisionDetails, hasDetails, PassReview, useItemDecisions } from "./ItemDecisions";
import { ItemLink } from "./ItemLink";
import { ItemStatus } from "./ItemStatus";
import { ItemThumbnail } from "./ItemThumbnail";
import { codeChip, mutedText, pill, rowIcon, SHOP_TONE, TONE } from "./productLook";
import { SaleSwitch } from "./SaleSwitch";

const cell = "px-4 py-3.5";

/** One item with the admin's decisions: passed review, on or off sale, into another group. */
export function AdminProductRow({ product, price, lastSeen }: { product: AdminProduct; price: string; lastSeen: string }) {
  const decisions = useItemDecisions(product);
  const { onSale, busy, moveOpen, toggleMove, saleForm } = decisions;

  return (
    <tbody className="border-b border-slate-800 last:border-0 light:border-slate-100">
      <tr className="hover:bg-slate-800/40 light:hover:bg-orange-50/40">
        <td className={cell}>
          <div className="flex min-w-64 items-start gap-3">
            <ItemThumbnail src={product.imageUrl} alt={product.displayName} themed />
            <div className="min-w-0">
              <div className="mb-0.5 flex items-center gap-1.5 font-[family-name:var(--font-jetbrains),monospace]">
                <ItemLink itemId={product.itemId} />
                <Link
                  href={productsHref({ ...NO_PRODUCT_FILTERS, typeCode: product.productTypeCode })}
                  prefetch={false}
                  title={product.typeName}
                  className={codeChip}
                >
                  {product.productTypeCode}
                </Link>
              </div>
              <p className="line-clamp-2 text-sm font-medium leading-snug" title={product.displayName}>
                {product.displayName}
              </p>
            </div>
          </div>
        </td>
        <td className={cell}>
          <div className="flex max-w-44 flex-col items-start gap-1">
            <span className="w-full truncate text-xs font-medium" title={product.shopName}>
              {product.shopName}
            </span>
            <span className={`${pill} ${TONE[SHOP_TONE[product.shopType]]}`}>{SHOP_TYPE_LABEL[product.shopType]}</span>
          </div>
        </td>
        <td className={`${cell} whitespace-nowrap text-right text-sm font-bold`}>{price}</td>
        <td className={cell}>
          <div className="flex flex-col items-start gap-1.5">
            <ItemStatus status={product.status} onUserSite={product.onUserSite} />
            <PassReview decisions={decisions} />
          </div>
        </td>
        <td className={cell}>
          <SaleSwitch itemId={product.itemId} onSale={onSale} disabled={busy} form={saleForm} />
        </td>
        <td className={`${cell} whitespace-nowrap text-xs ${mutedText}`}>{lastSeen}</td>
        <td className={`${cell} whitespace-nowrap`}>
          <button
            type="button"
            onClick={toggleMove}
            disabled={!onSale}
            aria-expanded={moveOpen}
            aria-label="ย้ายกลุ่ม"
            title="ย้ายกลุ่ม"
            className={rowIcon}
          >
            <FolderInput className="size-4" aria-hidden="true" />
          </button>
          <CopyButton text={() => product.link} label="คัดลอกลิงก์" copied="คัดลอกลิงก์แล้ว" className={rowIcon}>
            <Copy className="size-4" aria-hidden="true" />
          </CopyButton>
          <a
            href={product.link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="เปิดลิงก์ Shopee"
            title="เปิดลิงก์ Shopee"
            className={rowIcon}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </td>
      </tr>
      {hasDetails(decisions) ? (
        <tr>
          <td colSpan={7} className="px-4 pb-3.5">
            <DecisionDetails decisions={decisions} />
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}
