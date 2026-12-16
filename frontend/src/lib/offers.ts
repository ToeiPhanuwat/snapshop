import type { Product } from "@/types/api";

export interface OfferMark {
  cheapest: boolean;
  bestSeller: boolean;
}

/**
 * Which offers of one product type are the cheapest and the best sellers, in the order given. Every shop that ties is
 * marked. A single offer has nothing to be compared with, and sales that are zero or unknown make nobody a best
 * seller.
 */
export function markOffers(offers: Product[]): OfferMark[] {
  const comparable = offers.length >= 2;
  const lowest = Math.min(...offers.map((o) => o.price));
  const mostSold = Math.max(0, ...offers.map((o) => o.soldCount ?? 0));
  return offers.map((o) => ({
    cheapest: comparable && o.price === lowest,
    bestSeller: comparable && mostSold > 0 && o.soldCount === mostSold,
  }));
}

/** Percent below the shop's own full price; 0 when there is no full price above the price. */
export function discountPercent(price: number, listPrice: number | null): number {
  return listPrice !== null && listPrice > price ? Math.round(((listPrice - price) / listPrice) * 100) : 0;
}

export function maxDiscountPercent(offers: Product[]): number {
  return Math.max(0, ...offers.map((o) => discountPercent(o.price, o.listPrice)));
}
