"use client";

import { Check, ExternalLink, LoaderCircle } from "lucide-react";
import { Fragment, useId, useState } from "react";
import { confirmImageReviewAction } from "@/app/admin/actions";
import { ProductImage } from "@/components/product/ProductImage";
import { picturePlaceholder } from "@/components/ui/styles";
import { formatPrice } from "@/lib/format";
import { leftWithout, missingIn, pictureUse, withoutPicture, type PictureUse } from "@/lib/imageReview";
import type { ImageReview, ImageReviewItem, ReviewPicture } from "@/types/api";
import { useAnnouncedAction } from "./AdminNotice";
import { mutedText, panel, pill, primaryButton, rowIcon, TONE } from "./productLook";
import { GroupCode } from "./RuleGroupItems";

const tickBox = "size-4 shrink-0 accent-orange-500";
const line = "border-slate-800 light:border-slate-200";

/** Items the admin decides on come first. */
const ORDER: PictureUse[] = ["NONE", "OTHER", "THIS", "FEED"];

const USE_LOOK: Partial<Record<PictureUse, { label: string; tone: keyof typeof TONE }>> = {
  OTHER: { label: "มีรูปอื่นแล้ว", tone: "sky" },
  THIS: { label: "ใช้รูปนี้อยู่", tone: "emerald" },
  FEED: { label: "ใช้รูปจาก feed", tone: "violet" },
};

/** A choice for the picture the item had then; once it has another one, the admin has not chosen yet. */
type Tick = { on: boolean } & Pick<ImageReviewItem, "recordedImageUrl">;

const tickOf = ({ itemId, recordedImageUrl }: ImageReviewItem, on: boolean): [number, Tick] => [itemId, { on, recordedImageUrl }];

const n = (value: number) => value.toLocaleString("th-TH");

/** The items of one product and the uploaded picture they can share; the ticked ones use it once confirmed. */
export function ImageReviewCard({ review }: { review: ImageReview }) {
  const { typeCode, typeName, ruleTypeName, pictures, items } = review;
  const [chosenId, setChosenId] = useState<number | null>(null);
  /** What the admin ticked or unticked, by item id. An item left alone is ticked while it has no picture. */
  const [ticks, setTicks] = useState<ReadonlyMap<number, Tick>>(new Map());
  const [form, saving] = useAnnouncedAction(confirmImageReviewAction, () => typeName);
  const headingId = useId();

  const picture = pictures.find((p) => p.itemId === chosenId) ?? pictures[0];
  const rows = items
    .filter((item) => item.itemId !== picture.itemId)
    .map((item) => ({ item, use: pictureUse(item, picture) }))
    .sort((a, b) => ORDER.indexOf(a.use) - ORDER.indexOf(b.use));
  const free = rows.filter(({ use }) => use === "NONE" || use === "OTHER");
  const isTicked = (item: ImageReviewItem) => {
    const tick = ticks.get(item.itemId);
    return tick?.recordedImageUrl === item.recordedImageUrl ? tick.on : withoutPicture(item);
  };
  const ticked = free.filter(({ item }) => isTicked(item));
  const replaced = ticked.filter(({ use }) => use === "OTHER").length;
  const losing = leftWithout(
    ticked.map(({ item }) => item),
    pictures,
  );
  const missing = missingIn(review);
  const allTicked = free.length > 0 && ticked.length === free.length;
  const sameName = new Set(items.map((item) => item.displayName)).size === 1;
  const shops = new Set(items.map((item) => item.shopName)).size;

  const choosePicture = (itemId: number) => {
    setChosenId(itemId);
    setTicks(new Map());
  };
  return (
    <article aria-labelledby={headingId} className={`space-y-4 p-4 ${panel}`}>
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <GroupCode code={typeCode} />
            {missing > 0 ? (
              <span className={`${pill} ${TONE.amber}`}>ยังไม่มีรูป {n(missing)} รายการ</span>
            ) : (
              <span className={`${pill} ${TONE.emerald}`}>มีรูปครบแล้ว</span>
            )}
          </div>
          <h2 id={headingId} className="font-semibold leading-snug">
            {typeName}
          </h2>
          <p className={`text-xs ${mutedText}`}>กลุ่มตามกฎ: {ruleTypeName ?? "ไม่มี"}</p>
        </div>
        <p className={`text-xs ${mutedText}`}>
          {n(items.length)} รายการ · {n(shops)} ร้าน
        </p>
      </header>
      <div className="flex flex-col gap-4 lg:flex-row">
        <PictureToUse pictures={pictures} chosen={picture} choose={choosePicture} disabled={saving} />
        <div className={`min-w-0 flex-1 overflow-hidden rounded-xl border ${line}`}>
          <div className={`flex flex-wrap items-center justify-between gap-2 border-b bg-slate-800/40 px-3 py-2.5 light:bg-slate-50 ${line}`}>
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium has-disabled:cursor-default">
              <input
                type="checkbox"
                ref={(box) => {
                  if (box) box.indeterminate = ticked.length > 0 && !allTicked;
                }}
                checked={allTicked}
                onChange={() => setTicks(new Map(free.map(({ item }) => tickOf(item, !allTicked))))}
                disabled={saving || free.length === 0}
                className={tickBox}
              />
              เลือกทั้งหมด
            </label>
            <span className={`text-xs ${mutedText}`}>
              เลือก {n(ticked.length)} จาก {n(free.length)} รายการ
            </span>
          </div>
          <ul className="grid max-h-80 grid-cols-1 overflow-y-auto sm:grid-cols-2 2xl:grid-cols-3">
            {rows.map(({ item, use }) => (
              <ItemRow
                key={item.itemId}
                item={item}
                use={use}
                named={!sameName}
                ticked={use === "THIS" || (use !== "FEED" && isTicked(item))}
                tick={(on) => setTicks(new Map([...ticks, tickOf(item, on)]))}
                saving={saving}
              />
            ))}
          </ul>
        </div>
      </div>
      <form {...form} className={`flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center ${line}`}>
        <input type="hidden" name="pictureItemId" value={picture.itemId} />
        <input type="hidden" name="version" value={picture.version} />
        {ticked.map(({ item }) => (
          <Fragment key={item.itemId}>
            <input type="hidden" name="itemIds" value={item.itemId} />
            <input type="hidden" name="recordedImageUrls" value={item.recordedImageUrl ?? ""} />
          </Fragment>
        ))}
        <div className="min-w-0 flex-1 text-xs">
          <p className={mutedText}>
            <span className="font-semibold">หลังยืนยัน</span> {outcome(ticked.length, replaced, missing - (ticked.length - replaced))}
          </p>
          {losing > 0 ? (
            <p className="mt-1 text-amber-400 light:text-amber-700">อีก {n(losing)} รายการที่ใช้รูปเดิมนั้นจะไม่มีรูปจนกว่าจะ REVIEW ใหม่</p>
          ) : null}
        </div>
        <button
          disabled={saving || ticked.length === 0}
          className={`flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm ${primaryButton}`}
        >
          {saving ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
          {confirmLabel(saving, ticked.length)}
        </button>
      </form>
    </article>
  );
}

function confirmLabel(saving: boolean, count: number): string {
  if (saving) return "กำลังบันทึก…";
  return count > 0 ? `ใช้รูปนี้กับ ${n(count)} รายการ` : "ใช้รูปนี้";
}

/** @param left items that still have no picture afterwards */
function outcome(count: number, replaced: number, left: number): string {
  return [
    count > 0 ? `${n(count)} รายการใช้รูปนี้` : "ยังไม่ได้เลือกรายการ",
    replaced > 0 ? `ในนี้แทนรูปเดิม ${n(replaced)} รายการ` : "",
    left > 0 ? `เหลือ ${n(left)} รายการยังไม่มีรูป จะขึ้นที่นี่อีก` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function PictureToUse({
  pictures,
  chosen,
  choose,
  disabled,
}: {
  pictures: ReviewPicture[];
  chosen: ReviewPicture;
  choose: (itemId: number) => void;
  disabled: boolean;
}) {
  const radioName = useId();
  return (
    <div className="shrink-0 lg:w-52">
      <div className="flex gap-4 lg:block">
        <Picture src={chosen.url} alt="รูปที่จะใช้" className="size-28 lg:size-52" />
        <div className="min-w-0 text-xs lg:mt-2">
          <p className="font-semibold">รูปที่จะใช้</p>
          <p className={`mt-0.5 break-words ${mutedText}`}>อัปโหลดไว้ที่ {chosen.shopName}</p>
          <p className={`font-[family-name:var(--font-jetbrains),monospace] text-[11px] ${mutedText}`}>{chosen.itemId}</p>
        </div>
      </div>
      {pictures.length > 1 ? (
        <fieldset className="mt-3" disabled={disabled}>
          <legend className={`mb-1.5 text-xs font-semibold ${mutedText}`}>กลุ่มนี้มี {n(pictures.length)} รูป เลือกรูปเดียว</legend>
          <div className="flex flex-wrap gap-2">
            {pictures.map((p) => (
              <label
                key={p.itemId}
                title={p.shopName}
                className="cursor-pointer rounded-xl opacity-70 hover:opacity-100 has-checked:opacity-100 has-checked:ring-2 has-checked:ring-orange-500 has-focus-visible:outline-2 has-disabled:cursor-default"
              >
                <input
                  type="radio"
                  name={radioName}
                  checked={p.itemId === chosen.itemId}
                  onChange={() => choose(p.itemId)}
                  aria-label={`รูปของ ${p.shopName}`}
                  className="sr-only"
                />
                <Picture src={p.url} alt="" className="size-16" />
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}

function ItemRow({
  item,
  use,
  named,
  ticked,
  tick,
  saving,
}: {
  item: ImageReviewItem;
  use: PictureUse;
  /** Whether the item's name tells it from the others in the group. */
  named: boolean;
  ticked: boolean;
  tick: (on: boolean) => void;
  saving: boolean;
}) {
  const locked = use === "THIS" || use === "FEED";
  const look = USE_LOOK[use];
  return (
    <li className={`flex min-w-0 items-center gap-3 border-b px-3 py-2 ${line}`}>
      <label className={`flex min-w-0 flex-1 items-center gap-3 ${locked ? "opacity-60" : "cursor-pointer has-disabled:cursor-default"}`}>
        <input
          type="checkbox"
          checked={ticked}
          onChange={(event) => tick(event.target.checked)}
          disabled={locked || saving}
          aria-label={`${item.shopName} ${item.itemId}`}
          className={tickBox}
        />
        {look ? <Picture src={item.feedImageUrl ?? item.uploadedImageUrl} alt="" className="size-9 [&_span]:hidden [&_svg]:size-5" /> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium" title={item.shopName}>
            {item.shopName}
          </span>
          {named ? (
            <span className={`line-clamp-2 text-xs ${mutedText}`} title={item.displayName}>
              {item.displayName}
            </span>
          ) : null}
          <span className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] ${mutedText}`}>
            <span className="font-[family-name:var(--font-jetbrains),monospace]">{item.itemId}</span>
            <span>{formatPrice(item.price)}</span>
            {look ? <span className={`${pill} ${TONE[look.tone]}`}>{look.label}</span> : null}
          </span>
        </span>
      </label>
      <a
        href={item.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`เปิดลิงก์ Shopee ของ ${item.shopName}`}
        title="เปิดลิงก์ Shopee"
        className={rowIcon}
      >
        <ExternalLink className="size-4" aria-hidden="true" />
      </a>
    </li>
  );
}

function Picture({ src, alt, className }: { src: string | null; alt: string; className: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-xl border border-slate-700 bg-white light:border-slate-200 ${className}`}>
      <ProductImage src={src} alt={alt} placeholderClassName={picturePlaceholder} />
    </span>
  );
}
