// What the image-export page counts and writes, for one brand (search keyword) or for all of them.

import type { MissingImages } from "@/types/api";

/** The items of the chosen brand; an empty code is every brand together. */
export function missingImagesOf(brands: MissingImages[], code: string): { total: number; itemIds: string[] } {
  const chosen = brands.filter((brand) => !code || brand.code === code);
  return {
    total: chosen.reduce((sum, brand) => sum + brand.totalCount, 0),
    itemIds: chosen.flatMap((brand) => brand.missingItemIds),
  };
}

/** Share of items with a picture, rounded down so that 100% really means none is missing. */
export function completeness(total: number, missing: number): string {
  return total === 0 ? "–" : `${Math.floor(((total - missing) * 1000) / total) / 10}%`;
}

export function exportJson(itemIds: string[], pretty: boolean): string {
  return JSON.stringify(itemIds, null, pretty ? 2 : 0);
}
