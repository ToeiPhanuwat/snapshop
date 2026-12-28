"use client";

import { Check, ExternalLink } from "lucide-react";
import { useId, useState } from "react";
import { confirmItemReviewAction, saleAction } from "@/app/admin/actions";
import { formatPrice, formatPriceRange, SHOP_TYPE_LABEL } from "@/lib/format";
import type { GroupOnSite, ItemReview } from "@/types/api";
import { itemSubject, useAnnouncedAction } from "./AdminNotice";
import { ItemThumbnail } from "./ItemThumbnail";
import { inputBox, mutedText, outlineButton, panel, pill, primaryButton, rowIcon, SHOP_TONE, TONE } from "./productLook";
import { GroupCode } from "./RuleGroupItems";
import { SaleSwitch } from "./SaleSwitch";

/** The rest is a press away: names like these come by the dozen, and the closest are first. */
const SIMILAR_AT_FIRST = 5;

/** What is picked when the admin types the code of a group that is not listed. */
const TYPED = "typed";

const radio = "size-4 shrink-0 accent-orange-500";

/** One new item, the group the system chose for it, and the groups it may belong to instead. */
export function ItemReviewCard({ review: { item, group, similarGroups } }: { review: ItemReview }) {
  const [picked, setPicked] = useState(group.code);
  const [typed, setTyped] = useState("");
  const [allShown, setAllShown] = useState(false);
  const [confirmForm, confirming] = useAnnouncedAction(confirmItemReviewAction, itemSubject);
  const [saleForm, settingSale] = useAnnouncedAction(saleAction, itemSubject);
  const headingId = useId();
  const radioName = useId();
  // One decision at a time: while one runs, the other cannot be made.
  const busy = confirming || settingSale;
  const code = picked === TYPED ? typed.trim().toUpperCase() : picked;
  const moves = code !== "" && code !== group.code;
  const shown = allShown ? similarGroups : similarGroups.slice(0, SIMILAR_AT_FIRST);

  const option = (g: GroupOnSite, bySystem: boolean) => (
    <GroupOption key={g.code} group={g} bySystem={bySystem} name={radioName} checked={picked === g.code} pick={() => setPicked(g.code)} disabled={busy} />
  );
  return (
    <article aria-labelledby={headingId} className={`space-y-4 p-4 ${panel}`}>
      <header className="flex items-start gap-3">
        <ItemThumbnail src={item.imageUrl} alt={item.displayName} themed />
        <div className="min-w-0 flex-1">
          <p className={`font-[family-name:var(--font-jetbrains),monospace] text-[11px] ${mutedText}`}>{item.itemId}</p>
          <h2 id={headingId} className="text-sm font-semibold leading-snug">
            {item.displayName}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className={`text-xs ${mutedText}`}>{item.shopName}</span>
            <span className={`${pill} ${TONE[SHOP_TONE[item.shopType]]}`}>{SHOP_TYPE_LABEL[item.shopType]}</span>
            <span className="text-sm font-bold">{formatPrice(item.price)}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-2 sm:flex-row">
          <SaleSwitch itemId={item.itemId} onSale disabled={busy} form={saleForm} />
          <a href={item.link} target="_blank" rel="noopener noreferrer" aria-label="เปิดลิงก์ Shopee" title="เปิดลิงก์ Shopee" className={rowIcon}>
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </header>
      <fieldset className="space-y-2">
        <legend className={`mb-2 text-xs font-semibold ${mutedText}`}>สินค้านี้อยู่กลุ่มไหน</legend>
        {option(group, true)}
        {shown.map((g) => option(g, false))}
        {shown.length < similarGroups.length ? (
          <button type="button" onClick={() => setAllShown(true)} disabled={busy} className={`h-9 w-full px-4 text-sm ${outlineButton}`}>
            ดูอีก {(similarGroups.length - shown.length).toLocaleString("th-TH")} กลุ่ม
          </button>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 px-3 py-1 text-sm">
          <label className="flex cursor-pointer items-center gap-3 has-disabled:cursor-default">
            <input type="radio" name={radioName} checked={picked === TYPED} onChange={() => setPicked(TYPED)} disabled={busy} className={radio} />
            กลุ่มอื่น
          </label>
          <input
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
              setPicked(TYPED);
            }}
            disabled={busy}
            placeholder="PT000001"
            aria-label="รหัสกลุ่มอื่น"
            className={`h-8 w-32 ${inputBox}`}
          />
        </div>
      </fieldset>
      <form {...confirmForm} className="flex justify-end border-t border-slate-800 pt-3 light:border-slate-200">
        <input type="hidden" name="itemId" value={item.itemId} />
        <input type="hidden" name="from" value={group.code} />
        <input type="hidden" name="productTypeCode" value={code} />
        <button
          disabled={busy || code === ""}
          className={`flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm sm:w-auto ${primaryButton}`}
        >
          <Check className="size-4" aria-hidden="true" />
          {confirming ? "กำลังบันทึก…" : `${moves ? "ย้ายกลุ่มและยืนยัน" : "ยืนยันกลุ่มนี้"}${item.price === null ? " (รอราคา)" : ""}`}
        </button>
      </form>
    </article>
  );
}

function GroupOption({
  group: { code, name, mergedIntoCode, visibleCount, minPrice, maxPrice, imageUrl },
  bySystem,
  name: radioName,
  checked,
  pick,
  disabled,
}: {
  group: GroupOnSite;
  bySystem: boolean;
  name: string;
  checked: boolean;
  pick: () => void;
  disabled: boolean;
}) {
  const nameId = useId();
  const border = checked
    ? "border-orange-500 bg-orange-500/5"
    : "border-slate-800 hover:border-slate-600 light:border-slate-200 light:hover:border-slate-300";
  return (
    <label className={`flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2.5 has-disabled:cursor-default ${border}`}>
      <input type="radio" name={radioName} checked={checked} onChange={pick} disabled={disabled} aria-labelledby={nameId} className={radio} />
      <ItemThumbnail src={imageUrl} alt="" themed />
      <span className="min-w-40 flex-1">
        <span id={nameId} className="block text-sm leading-snug">
          {name}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <GroupCode code={code} />
          <span className={`text-xs ${mutedText}`}>
            {minPrice === null || maxPrice === null
              ? "ยังไม่มีสินค้าบนเว็บ"
              : `${visibleCount.toLocaleString("th-TH")} รายการบนเว็บ · ${formatPriceRange(minPrice, maxPrice)}`}
          </span>
          {bySystem ? <span className={`${pill} ${TONE.sky}`}>ระบบเลือกให้</span> : null}
          {mergedIntoCode ? <span className={`${pill} ${TONE.slate}`}>แสดงในกลุ่ม {mergedIntoCode}</span> : null}
        </span>
      </span>
    </label>
  );
}
