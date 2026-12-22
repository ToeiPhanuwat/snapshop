"use client";

import { Check, Copy, ExternalLink, FolderInput } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { moveAction, resolveAction, saleAction, type ActionState } from "@/app/admin/actions";
import { ProductImage } from "@/components/product/ProductImage";
import { CopyButton } from "@/components/ui/CopyButton";
import { picturePlaceholder } from "@/components/ui/styles";
import { SHOP_TYPE_LABEL, STATUS_LABEL } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import type { AdminProduct } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { inputBox, mutedText, pill, primaryButton, rowIcon, SHOP_TONE, STATUS_LOOK, TONE } from "./productLook";
import { useSaleNotice } from "./SaleNotice";

const cell = "px-4 py-3.5";

/** One item with the admin's decisions: passed review, on or off sale, into another group. */
export function AdminProductRow({ product, price, lastSeen }: { product: AdminProduct; price: string; lastSeen: string }) {
  const [resolveState, resolve, resolving] = useActionState(resolveAction, null);
  const [moveState, move, moving] = useActionState(moveAction, null);
  const announce = useSaleNotice();
  const [, setSale, settingSale] = useActionState(async (before: ActionState, form: FormData) => {
    const state = await saleAction(before, form);
    if (state) announce({ itemId: product.itemId, state });
    return state;
  }, null);
  const [moveOpen, setMoveOpen] = useState(false);
  // One decision at a time: while any runs, none of the others can be made.
  const busy = resolving || moving || settingSale;
  const onSale = product.status !== "DISCONTINUED";
  const showMove = moveOpen && onSale;
  const itemId = <input type="hidden" name="itemId" value={product.itemId} />;

  return (
    <tbody className="border-b border-slate-800 last:border-0 light:border-slate-100">
      <tr className="hover:bg-slate-800/40 light:hover:bg-orange-50/40">
        <td className={cell}>
          <div className="flex min-w-64 items-start gap-3">
            <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-white light:border-slate-200">
              <ProductImage src={product.imageUrl} alt={product.displayName} placeholderClassName={picturePlaceholder} />
            </div>
            <div className="min-w-0">
              <div className="mb-0.5 flex items-center gap-1.5 font-[family-name:var(--font-jetbrains),monospace]">
                <span className={`text-[11px] ${mutedText}`}>{product.itemId}</span>
                <Link
                  href={productsHref({ ...NO_PRODUCT_FILTERS, typeCode: product.productTypeCode })}
                  prefetch={false}
                  title={product.typeName}
                  className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-orange-400 hover:underline light:bg-slate-100 light:text-orange-700"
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
            <span className={`${pill} ${TONE[STATUS_LOOK[product.status].tone]}`}>{STATUS_LABEL[product.status]}</span>
            {product.status === "REVIEW" ? (
              <form action={resolve}>
                {itemId}
                <button
                  disabled={busy}
                  className={`${pill} cursor-pointer border-transparent bg-emerald-600 text-white hover:bg-emerald-700 disabled:cursor-default disabled:opacity-50`}
                >
                  <Check className="size-3" aria-hidden="true" />
                  ตรวจแล้ว
                </button>
              </form>
            ) : null}
          </div>
        </td>
        <td className={cell}>
          <form action={setSale} onSubmit={() => announce(null)} className="flex">
            {itemId}
            <input type="hidden" name="onSale" value={String(!onSale)} />
            <button
              role="switch"
              aria-checked={onSale}
              aria-label="เปิดขาย"
              title={onSale ? "กดเพื่อเลิกขาย" : "กดเพื่อกลับมาขาย"}
              disabled={busy}
              className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors disabled:cursor-default disabled:opacity-50 ${
                onSale ? "bg-emerald-500" : "bg-slate-600 light:bg-slate-300"
              }`}
            >
              <span className={`size-3.5 rounded-full bg-white transition-transform ${onSale ? "translate-x-4.5" : "translate-x-1"}`} />
            </button>
          </form>
        </td>
        <td className={`${cell} whitespace-nowrap text-xs ${mutedText}`}>{lastSeen}</td>
        <td className={`${cell} whitespace-nowrap`}>
          <button
            type="button"
            onClick={() => setMoveOpen(!moveOpen)}
            disabled={!onSale}
            aria-expanded={showMove}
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
      {showMove || resolveState || moveState ? (
        <tr>
          <td colSpan={7} className="px-4 pb-3.5">
            <div className="flex flex-wrap items-center gap-3">
              {showMove ? (
                <form action={move} className="flex items-center gap-2">
                  {itemId}
                  <span className={`text-xs ${mutedText}`}>ย้ายไปกลุ่ม</span>
                  <input name="productTypeCode" placeholder="PT000001" aria-label="ย้ายไปกลุ่ม" className={`h-8 w-28 ${inputBox}`} />
                  <button disabled={busy} className={`h-8 rounded-lg px-3 text-xs ${primaryButton}`}>
                    ย้าย
                  </button>
                </form>
              ) : null}
              <ActionMessage state={resolveState} themed />
              <ActionMessage state={moveState} themed />
            </div>
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}
