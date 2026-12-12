// The home page's filters. They live in the address (?q=&category=&offers=&sort=&page=), so a filtered list can be
// bookmarked and the back button works. This is the one place that reads, writes and translates them.

import type { TypeSort } from "@/types/api";
import { MOCK_CATEGORIES, PRODUCT_CATEGORY } from "./mockCategories";
import { pageIndex } from "./paging";

export interface HomeFilters {
  q: string;
  /** Empty = every category. */
  category: string;
  /** 0 = any number of offers. */
  minOffers: number;
  sort: TypeSort;
  /** Counted from 0, as the backend does. */
  page: number;
}

export const NO_FILTERS: HomeFilters = { q: "", category: "", minOffers: 0, sort: "RECOMMENDED", page: 0 };

export const OFFER_CHOICES = [1, 2, 3];

/** The sort orders as the address (and the dropdown) writes them. */
export const SORT_CHOICES: { value: string; sort: TypeSort; label: string }[] = [
  { value: "", sort: "RECOMMENDED", label: "ราคา: แนะนำ" },
  { value: "price-asc", sort: "PRICE_ASC", label: "ราคา: ต่ำไปสูง" },
  { value: "price-desc", sort: "PRICE_DESC", label: "ราคา: สูงไปต่ำ" },
];

export function sortChoice(sort: TypeSort): string {
  return SORT_CHOICES.find((choice) => choice.sort === sort)!.value;
}

export function sortFrom(value: string): TypeSort {
  return SORT_CHOICES.find((choice) => choice.value === value)?.sort ?? "RECOMMENDED";
}

export function parseFilters(params: Record<string, string | string[] | undefined>): HomeFilters {
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const category = text("category");
  const offers = Number(text("offers"));
  return {
    q: text("q"),
    category: (MOCK_CATEGORIES as readonly string[]).includes(category) ? category : "",
    minOffers: OFFER_CHOICES.includes(offers) ? offers : 0,
    sort: sortFrom(text("sort")),
    page: pageIndex(params.page),
  };
}

/** The address parameters of the filters, without the page. */
export function filterParams(filters: HomeFilters): Record<string, string | undefined> {
  return {
    q: filters.q || undefined,
    category: filters.category || undefined,
    offers: filters.minOffers ? String(filters.minOffers) : undefined,
    sort: sortChoice(filters.sort) || undefined,
  };
}

/** The first page of the list with these filters. */
export function filtersHref(filters: HomeFilters): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filterParams(filters))) {
    if (value) search.set(key, value);
  }
  const text = search.toString();
  return text ? `/?${text}` : "/";
}

/**
 * What to ask the backend, or null when nothing can match. The backend knows no categories yet (they are mock
 * data): every product is in {@link PRODUCT_CATEGORY}, and searching for that category's name finds them all.
 */
export function backendSearch(filters: HomeFilters): Omit<HomeFilters, "category"> | null {
  const { category, ...search } = filters;
  if (category && category !== PRODUCT_CATEGORY) {
    return null;
  }
  const q = search.q.trim();
  const namesCategory = q !== "" && PRODUCT_CATEGORY.includes(q);
  return { ...search, q: namesCategory ? "" : q };
}
