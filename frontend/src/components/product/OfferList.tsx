import { ExternalLink, Flame, PackageCheck, ShoppingBag, Star, Store, Tag } from "lucide-react";
import type { ReactNode } from "react";
import { picturePlaceholder } from "@/components/ui/styles";
import { formatStartingPrice } from "@/lib/format";
import { discountPercent, markOffers, type OfferMark } from "@/lib/offers";
import type { Product, ShopType } from "@/types/api";
import { ProductImage } from "./ProductImage";
import { ShopLink } from "./ShopLink";

type Mark = "both" | "cheapest" | "best" | "none";

const markName = ({ cheapest, bestSeller }: OfferMark): Mark => {
  if (cheapest) return bestSeller ? "both" : "cheapest";
  return bestSeller ? "best" : "none";
};

/** The frame is the colour behind the card, showing around it; half and half for an offer that is both. */
const FRAME: Record<Mark, string> = {
  both: "p-0.5 bg-[linear-gradient(135deg,var(--color-emerald-400)_50%,var(--color-amber-400)_50%)] shadow-lg shadow-emerald-500/10",
  cheapest: "p-0.5 bg-emerald-400 shadow-lg shadow-emerald-500/10",
  best: "p-0.5 bg-amber-400 shadow-lg shadow-amber-500/10",
  none: "p-px bg-slate-800 light:bg-slate-200",
};

const TINT: Record<Mark, string> = {
  both: "bg-gradient-to-br from-emerald-500/10 via-transparent to-amber-400/10",
  cheapest: "bg-gradient-to-r from-emerald-500/10 to-transparent",
  best: "bg-gradient-to-r from-amber-400/10 to-transparent",
  none: "",
};

const GREEN = {
  price: "text-emerald-400 light:text-emerald-600",
  button: "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300",
};

/** The price and the button take the colour of the label; the price's wins when an offer has both. */
const ACCENT: Record<Mark, { price: string; button: string }> = {
  both: GREEN,
  cheapest: GREEN,
  best: {
    price: "text-amber-400 light:text-amber-600",
    button: "bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-300",
  },
  none: {
    price: "text-white light:text-slate-900",
    button:
      "border border-slate-700 bg-slate-800 text-white hover:bg-slate-700 light:border-slate-200 light:bg-slate-100 light:text-slate-800 light:hover:bg-slate-200",
  },
};

const chip = "rounded border px-2 py-0.5 text-[10px] font-bold tracking-wide";

const SHOP_CHIP: Record<ShopType, { label: string; colour: string }> = {
  MALL: { label: "MALL", colour: "border-rose-500/30 bg-rose-500/20 text-rose-400 light:text-rose-600" },
  PREFERRED: { label: "ร้านแนะนำ", colour: "border-amber-500/30 bg-amber-500/20 text-amber-400 light:text-amber-700" },
  REGULAR: {
    label: "ร้านค้าทั่วไป",
    colour: "border-slate-700 bg-slate-800 text-slate-400 light:border-slate-200 light:bg-slate-100 light:text-slate-500",
  },
};

const badge = "flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold text-slate-950 shadow";

function Badges({ cheapest, bestSeller }: OfferMark) {
  if (!cheapest && !bestSeller) return null;
  return (
    <div className="absolute -top-3 left-5 z-10 flex items-center gap-1.5">
      {cheapest ? (
        <span className={`${badge} bg-emerald-400`}>
          <Tag className="size-3" aria-hidden="true" />
          ราคาถูกที่สุด
        </span>
      ) : null}
      {bestSeller ? (
        <span className={`${badge} bg-amber-400`}>
          <Flame className="size-3" aria-hidden="true" />
          ขายดีที่สุด
        </span>
      ) : null}
    </div>
  );
}

const strong = "font-semibold text-slate-200 light:text-slate-800";
const fact = "flex items-center gap-1";

/** What a shop says about the item; anything missing or zero is left out. */
function Facts({ offer }: { offer: Product }) {
  const sold = offer.soldText && offer.soldCount !== 0 ? offer.soldText : null;
  const facts: ReactNode[] = [];
  if (offer.itemRating) {
    facts.push(
      <span key="rating" className={fact} title="คะแนนสินค้า">
        <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
        <strong className={strong}>{offer.itemRating.toFixed(1)}</strong>
      </span>,
    );
  }
  if (sold) {
    facts.push(
      <span key="sold" className={fact}>
        <ShoppingBag className="size-3.5 text-amber-400" aria-hidden="true" />
        <span>
          ขายแล้ว <strong className={strong}>{sold}</strong> ชิ้น
        </span>
      </span>,
    );
  }
  if (offer.stock) {
    facts.push(
      <span key="stock" className={fact}>
        <PackageCheck className="size-3.5 text-emerald-400" aria-hidden="true" />
        <span>
          คงเหลือ <strong className={strong}>{offer.stock}</strong> ชิ้น
        </span>
      </span>,
    );
  }
  if (facts.length === 0) return null;
  return <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400 light:text-slate-500">{facts}</div>;
}

function Price({ offer, colour }: { offer: Product; colour: string }) {
  const off = discountPercent(offer.price, offer.listPrice);
  return (
    <div className="md:text-right">
      {off > 0 ? (
        <div className="flex items-center gap-1.5 md:justify-end">
          <span className="text-xs text-slate-500 line-through">{formatStartingPrice(offer.listPrice!)}</span>
          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-bold text-emerald-400 light:text-emerald-700">
            -{off}%
          </span>
        </div>
      ) : null}
      <div className={`mt-1 text-2xl font-bold leading-none sm:text-3xl ${colour}`}>{formatStartingPrice(offer.price)}</div>
    </div>
  );
}

function OfferCard({ offer, mark }: { offer: Product; mark: OfferMark }) {
  const name = markName(mark);
  const shop = SHOP_CHIP[offer.shopType];
  return (
    <article data-mark={name} className={`relative rounded-3xl ${FRAME[name]}`}>
      <Badges {...mark} />
      <div className="rounded-[calc(1.5rem-2px)] bg-slate-900 light:bg-white">
        <div className={`flex flex-col gap-4 rounded-[calc(1.5rem-2px)] p-4 pt-5 sm:p-5 md:flex-row md:items-center ${TINT[name]}`}>
          <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
            {/* A shop's picture sits only on that shop's own link. */}
            <ShopLink
              href={offer.link}
              label={`ไปที่ร้านค้า: ${offer.displayName}`}
              className="block size-24 shrink-0 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-800 sm:size-36 md:size-40 light:border-slate-200 light:bg-slate-100"
            >
              <ProductImage
                src={offer.imageUrl}
                alt={offer.displayName}
                placeholderClassName={picturePlaceholder}
              />
            </ShopLink>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className={`${chip} ${shop.colour}`}>{shop.label}</span>
                <span className="min-w-0 truncate text-xs font-semibold sm:text-sm">{offer.shopName}</span>
                {offer.shopRating ? (
                  <span
                    title="คะแนนร้านค้า"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/90 px-2 py-0.5 text-[11px] font-semibold light:border-slate-200 light:bg-slate-100"
                  >
                    <Store className="size-3 text-amber-400" aria-hidden="true" />
                    {offer.shopRating.toFixed(1)}
                  </span>
                ) : null}
              </div>
              <h2 title={offer.displayName} className="line-clamp-3 text-sm font-medium leading-snug sm:line-clamp-2 sm:text-base">
                {offer.displayName}
              </h2>
              <Facts offer={offer} />
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-3 md:justify-end md:border-t-0 md:pt-0 light:border-slate-200">
            <Price offer={offer} colour={ACCENT[name].price} />
            <ShopLink
              href={offer.link}
              className={`flex shrink-0 items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold transition sm:text-sm ${ACCENT[name].button}`}
            >
              <span>ไปที่ร้านค้า</span>
              <ExternalLink className="size-4" aria-hidden="true" />
            </ShopLink>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Every shop's offer for one product type, in the order the API sends (cheapest first). */
export function OfferList({ offers }: { offers: Product[] }) {
  const marks = markOffers(offers);
  return (
    <ul className="space-y-5">
      {offers.map((offer, i) => (
        <li key={offer.itemId}>
          <OfferCard offer={offer} mark={marks[i]} />
        </li>
      ))}
    </ul>
  );
}
