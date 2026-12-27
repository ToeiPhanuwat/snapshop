"use client";

import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatPrice, formatPriceRange, STATUS_LABEL } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import { waits } from "@/lib/ruleGroupOutcome";
import type { RuleGroupItem, RuleNameGroup } from "@/types/api";
import type { AnnouncedForm } from "./AdminNotice";
import { ItemThumbnail } from "./ItemThumbnail";
import { codeChip, mutedText, pill, rowIcon, STATUS_LOOK, TONE } from "./productLook";
import { SaleSwitch } from "./SaleSwitch";

/** A longer list is folded, so the cards below it stay within reach. */
const ALWAYS_SHOWN = 3;
const PICTURES_WHEN_FOLDED = 4;

/** A group's code, leading to its items. */
export function GroupCode({ code }: { code: string }) {
  return (
    <Link
      href={productsHref({ ...NO_PRODUCT_FILTERS, typeCode: code })}
      prefetch={false}
      title="ดูสินค้าในกลุ่มนี้"
      className={`font-[family-name:var(--font-jetbrains),monospace] ${codeChip}`}
    >
      {code}
    </Link>
  );
}

export function itemsAndPrices(items: RuleGroupItem[]): string {
  const prices = items.flatMap((item) => item.price ?? []);
  const range = prices.length > 0 ? formatPriceRange(Math.min(...prices), Math.max(...prices)) : "ยังไม่มีราคา";
  return `${items.length.toLocaleString("th-TH")} รายการ · ${range}`;
}

/** @param merge the tick that merges the group; null when there is nothing to choose between */
export function NameGroupBlock({
  ruleCode,
  nameGroup,
  merge,
  busy,
  saleForm,
}: {
  ruleCode: string;
  nameGroup: RuleNameGroup;
  merge: { chosen: boolean; choose: (merged: boolean) => void } | null;
  busy: boolean;
  saleForm: AnnouncedForm;
}) {
  const { code, name, mergedIntoCode, items } = nameGroup;
  const foldable = items.length > ALWAYS_SHOWN;
  const [unfolded, setUnfolded] = useState(false);
  const open = unfolded || !foldable;
  const mergedHere = mergedIntoCode === ruleCode;
  const waiting = items.filter(waits).length;
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <div role="group" aria-label={name} className="overflow-hidden rounded-xl border border-slate-800 light:border-slate-200">
      <div className="flex items-start gap-3 bg-slate-800/40 px-3 py-2.5 light:bg-slate-50">
        {merge ? (
          <input
            type="checkbox"
            checked={mergedIntoCode === null ? merge.chosen : mergedHere}
            onChange={(event) => merge.choose(event.target.checked)}
            disabled={busy || mergedIntoCode !== null}
            aria-label={`รวม ${code}`}
            className="mt-0.5 size-4 shrink-0 accent-orange-500"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug">{name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <GroupCode code={code} />
            <span className={`text-xs ${mutedText}`}>{itemsAndPrices(items)}</span>
            {!open && waiting > 0 ? <span className={`${pill} ${TONE.amber}`}>รอตรวจ {waiting} รายการ</span> : null}
            {mergedHere ? <span className={`${pill} ${TONE.emerald}`}>รวมเข้ากลุ่มนี้แล้ว</span> : null}
            {mergedIntoCode && !mergedHere ? <span className={`${pill} ${TONE.slate}`}>รวมเข้า {mergedIntoCode} แล้ว</span> : null}
          </div>
        </div>
        {foldable ? (
          <button
            type="button"
            onClick={() => setUnfolded(!unfolded)}
            aria-expanded={open}
            className={`items-center gap-1 whitespace-nowrap text-xs ${rowIcon}`}
          >
            {open ? "ซ่อนรายการ" : "ดูรายการ"}
            <Chevron className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {open ? (
        <ul className="max-h-96 divide-y divide-slate-800 overflow-y-auto border-t border-slate-800 light:divide-slate-100 light:border-slate-200">
          {items.map((item) => (
            <ItemRow key={item.itemId} item={item} busy={busy} saleForm={saleForm} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap gap-2 border-t border-slate-800 p-3 light:border-slate-200">
          {foldedPictures(items).map((item) => (
            <ItemThumbnail key={item.itemId} src={item.imageUrl} alt={item.displayName} themed />
          ))}
        </div>
      )}
    </div>
  );
}

function foldedPictures(items: RuleGroupItem[]): RuleGroupItem[] {
  const withPicture = items.filter((item) => item.imageUrl);
  return withPicture.length > 0 ? withPicture.slice(0, PICTURES_WHEN_FOLDED) : items.slice(0, 1);
}

function ItemRow({ item, busy, saleForm }: { item: RuleGroupItem; busy: boolean; saleForm: AnnouncedForm }) {
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <ItemThumbnail src={item.imageUrl} alt={item.displayName} themed />
      <div className="min-w-0 flex-1">
        <p className={`font-[family-name:var(--font-jetbrains),monospace] text-[11px] ${mutedText}`}>{item.itemId}</p>
        <p className="line-clamp-2 text-sm leading-snug" title={item.displayName}>
          {item.displayName}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className={`text-xs ${mutedText}`}>{item.shopName}</span>
          <span className="text-sm font-bold">{formatPrice(item.price)}</span>
          <span className={`${pill} ${TONE[STATUS_LOOK[item.status].tone]}`}>{STATUS_LABEL[item.status]}</span>
          {item.inRule ? null : <span className={`${pill} ${TONE.slate}`}>ไม่ได้อยู่ในกลุ่มตามกฎนี้</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row">
        <SaleSwitch itemId={item.itemId} onSale disabled={busy} form={saleForm} />
        <a
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="เปิดลิงก์ Shopee"
          title="เปิดลิงก์ Shopee"
          className={rowIcon}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}
