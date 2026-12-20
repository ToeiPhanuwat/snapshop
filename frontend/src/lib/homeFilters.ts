// The home page's filters. They live in the address (?q=&category=&brand=&offers=&sort=&page=), so a filtered list can be
// bookmarked. Dropdowns, categories, brands and reset add to the browser history (Back undoes them); typing does not. This is the one place that reads, writes and translates them.

import type { Category, Keyword, TypeSort } from "@/types/api";
import { pageIndex } from "./paging";

export interface HomeFilters {
  q: string;
  /** Code of a shop category; empty = every category. */
  category: string;
  /** Code of a brand (the backend's search keyword); empty = every brand. */
  brand: string;
  /** 0 = any number of offers. */
  minOffers: number;
  sort: TypeSort;
  /** Counted from 0, as the backend does. */
  page: number;
}

export const NO_FILTERS: HomeFilters = { q: "", category: "", brand: "", minOffers: 0, sort: "RECOMMENDED", page: 0 };

export const OFFER_CHOICES = [1, 2, 3];

/** The longest search the backend accepts (PublicTypeSearchRequest). */
export const MAX_SEARCH = 100;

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

/** The brands to choose from in a category; without a category, all of them. */
export function brandsIn(categories: Category[], category: string): Keyword[] {
  return categories.filter((c) => !category || c.code === category).flatMap((c) => c.keywords);
}

/** Reads the address; a category or brand the site does not have counts as not chosen. */
export function parseFilters(params: Record<string, string | string[] | undefined>, categories: Category[]): HomeFilters {
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const category = categories.some((c) => c.code === text("category")) ? text("category") : "";
  const brand = brandsIn(categories, category).some((b) => b.code === text("brand")) ? text("brand") : "";
  const offers = Number(text("offers"));
  return {
    q: text("q").slice(0, MAX_SEARCH),
    category,
    brand,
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
    brand: filters.brand || undefined,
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

/** "สกินแคร์และความงาม" is also found by "สกินแคร์" and by "ความงาม". */
function isNameOf(category: Category, q: string): boolean {
  return [category.name, ...category.name.split("และ")].includes(q);
}

/** What to ask the backend. Searching for exactly a category's name asks for the whole category, not for the words. */
export function backendSearch(filters: HomeFilters, categories: Category[]) {
  const { brand, ...search } = filters;
  const q = search.q.trim();
  const named = categories.find((c) => isNameOf(c, q) && (!search.category || c.code === search.category));
  return named ? { ...search, q: "", category: named.code, keyword: brand } : { ...search, q, keyword: brand };
}
