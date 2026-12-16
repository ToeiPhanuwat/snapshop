import { ArrowDownNarrowWide, Store } from "lucide-react";
import { picturePlaceholder } from "@/components/ui/styles";
import { formatPriceRange } from "@/lib/format";
import { maxDiscountPercent } from "@/lib/offers";
import type { ProductTypeDetail } from "@/types/api";
import { ProductImage } from "./ProductImage";
import { ShopLink } from "./ShopLink";

const frame =
  "block size-24 shrink-0 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-lg sm:size-32 light:border-slate-200 light:bg-slate-100";

/** The picture only ever leads to the shop it came from, and says which shop that is. */
function Picture({ type }: { type: ProductTypeDetail }) {
  const image = (
    <ProductImage
      src={type.image?.url ?? null}
      alt={type.name}
      placeholderClassName={picturePlaceholder}
    />
  );
  if (!type.image) return <span className={frame}>{image}</span>;
  return (
    <div className="shrink-0">
      <ShopLink href={type.link} label={`ไปที่ร้าน ${type.image.shopName}`} className={frame}>
        {image}
      </ShopLink>
      <p className="mt-1.5 flex w-24 items-center gap-1 text-[11px] text-slate-400 sm:w-32 light:text-slate-500">
        <Store className="size-3 shrink-0 text-amber-500" aria-hidden="true" />
        <span className="truncate">{type.image.shopName}</span>
      </p>
    </div>
  );
}

/** The product type as a whole; the offers themselves are listed below it. */
export function GroupSummary({ type }: { type: ProductTypeDetail }) {
  const discount = maxDiscountPercent(type.offers);
  return (
    <section className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 md:flex-row md:items-center light:border-slate-200 light:bg-white">
      <div className="flex items-center gap-4 sm:gap-5">
        <Picture type={type} />
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 light:text-slate-500">
            {type.offerCount > 1 ? (
              <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400 light:text-emerald-700">
                <ArrowDownNarrowWide className="size-3" aria-hidden="true" />
                เรียงราคา: น้อยไปมาก
              </span>
            ) : null}
            <span>พบ {type.offerCount} ข้อเสนอ</span>
          </div>
          <h1 className="line-clamp-3 text-base font-bold sm:text-xl">{type.name}</h1>
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-6 border-t border-slate-800 pt-4 md:justify-end md:border-t-0 md:pt-0 light:border-slate-200">
        <div>
          <span className="block text-xs text-slate-400 light:text-slate-500">ช่วงราคา</span>
          <span className="whitespace-nowrap text-xl font-bold text-emerald-400 sm:text-2xl light:text-emerald-600">
            {formatPriceRange(type.minPrice, type.maxPrice)}
          </span>
        </div>
        {discount > 0 ? (
          <div className="border-l border-slate-800 pl-6 text-right light:border-slate-200">
            <span className="block text-xs text-slate-400 light:text-slate-500">ลดจากราคาเต็มของร้าน</span>
            <span className="text-base font-bold text-emerald-400 sm:text-lg light:text-emerald-600">สูงสุด -{discount}%</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
