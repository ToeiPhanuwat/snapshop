import { ChevronRight, Layers, Store } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatStartingPrice } from "@/lib/format";
import type { ProductTypeSummary } from "@/types/api";
import { ProductImage } from "./ProductImage";
import { ShareButton } from "./ShareButton";

const offersBadge =
  "absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-md transition hover:bg-amber-300";
const mainButton =
  "flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/10 transition hover:bg-amber-300 sm:text-sm";

/** A link to the shop's own page for the offer; affiliate links are marked as such. */
function ShopLink({ href, className, label, children }: { href: string; className: string; label?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer sponsored" aria-label={label} className={className}>
      {children}
    </a>
  );
}

/** With one offer there is nothing to compare, so everything leads straight to the shop. */
export function ProductTypeCard({ type, category }: { type: ProductTypeSummary; category: string }) {
  const comparable = type.offerCount >= 2;
  const comparison = `/types/${type.code}`;
  const offers = (
    <>
      <Layers className="size-3" aria-hidden="true" />
      <span>{type.offerCount} ข้อเสนอ</span>
    </>
  );
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-lg transition-all duration-300 hover:border-amber-400/60 light:border-slate-200 light:bg-white">
      <div className="relative aspect-square w-full overflow-hidden bg-slate-800 light:bg-slate-100">
        {/* The shop's picture sits only on that shop's own link. */}
        <ShopLink href={type.link} label={`ไปที่ร้านค้า: ${type.name}`} className="block size-full">
          <span className="block size-full opacity-95 transition duration-500 group-hover:scale-105 group-hover:opacity-100">
            <ProductImage
              src={type.image?.url ?? null}
              alt={type.name}
              placeholderClassName="bg-slate-800 text-slate-400 light:bg-slate-100"
            />
          </span>
          <span
            data-testid="picture-shade"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent via-30% to-transparent light:from-white/80"
          />
        </ShopLink>
        <span className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur-md light:border-slate-200 light:bg-white/90 light:text-slate-700">
          {category}
        </span>
        {comparable ? (
          <Link href={comparison} className={offersBadge}>
            {offers}
          </Link>
        ) : (
          <ShopLink href={type.link} className={offersBadge}>
            {offers}
          </ShopLink>
        )}
        {type.image ? (
          <div className="pointer-events-none absolute bottom-2.5 left-3.5 right-3.5 flex items-center gap-1.5 text-xs text-slate-300 light:text-slate-600">
            <Store className="size-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="truncate font-medium">{type.image.shopName}</span>
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <h2 className="line-clamp-2 text-sm font-semibold leading-snug transition-colors group-hover:text-amber-300 sm:text-base light:group-hover:text-amber-600">
          {type.name}
        </h2>
        <div className="mt-4 border-t border-slate-800/90 pt-3.5 light:border-slate-200">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <span className="block text-[11px] text-slate-400 light:text-slate-500">ราคาเริ่มต้น</span>
              <span className="text-2xl font-bold tracking-tight text-amber-400 light:text-amber-600">
                {formatStartingPrice(type.minPrice)}
              </span>
            </div>
            {comparable ? (
              <span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-400 light:text-emerald-700">
                พร้อมเปรียบเทียบ
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {comparable ? (
              <Link href={comparison} className={mainButton}>
                <span>เช็ค {type.offerCount} ข้อเสนอ</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            ) : (
              <ShopLink href={type.link} className={mainButton}>
                <span>ไปที่ร้าน</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </ShopLink>
            )}
            <ShareButton code={type.code} name={type.name} />
          </div>
        </div>
      </div>
    </article>
  );
}
