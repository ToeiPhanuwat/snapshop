// The filters of the admin's product list. They live in the address, so a filtered list can be reloaded and shared.
// This is the one place that reads and writes them.

import type { AdminProductStatus, ShopType } from "@/types/api";
import { SHOP_TYPE_LABEL, STATUS_LABEL } from "./format";
import { pageIndex, pageParam } from "./paging";

export interface ProductFilters {
  /** Part of the name. */
  name: string;
  /** Part of the shop's name. */
  shop: string;
  /** A whole item id. */
  itemId: string;
  /** A whole group code. */
  typeCode: string;
  /** Empty = every type. */
  shopType: ShopType | "";
  /** Empty = every status. */
  status: AdminProductStatus | "";
  /** Counted from 0, as the backend does. */
  page: number;
  size: number;
}

export const PAGE_SIZES = [25, 50, 75, 100];

export const NO_PRODUCT_FILTERS: ProductFilters = {
  name: "",
  shop: "",
  itemId: "",
  typeCode: "",
  shopType: "",
  status: "",
  page: 0,
  size: PAGE_SIZES[0],
};

/** The longest text the backend accepts (AdminProductSearchRequest). */
const MAX_TEXT = 100;

/** Only digits, and few enough to be a number the backend can hold. */
const ITEM_ID = /^\d{1,18}$/;

const isKeyOf = <T extends string>(labels: Record<T, string>, value: string): value is T => Object.hasOwn(labels, value);

/** Reads the address or the search form; a value the page does not offer counts as not given. */
export function parseProductFilters(params: Record<string, unknown>): ProductFilters {
  const text = (key: string) => (typeof params[key] === "string" ? params[key].trim() : "");
  const [itemId, shopType, status, size] = [text("itemId"), text("shopType"), text("status"), Number(text("size"))];
  return {
    name: text("name").slice(0, MAX_TEXT),
    shop: text("shop").slice(0, MAX_TEXT),
    itemId: ITEM_ID.test(itemId) ? itemId : "",
    typeCode: text("typeCode").toUpperCase(),
    shopType: isKeyOf(SHOP_TYPE_LABEL, shopType) ? shopType : "",
    status: isKeyOf(STATUS_LABEL, status) ? status : "",
    page: pageIndex(text("page")),
    size: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0],
  };
}

export function productsHref({ page, size, ...search }: ProductFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value) params.set(key, value);
  }
  if (size !== PAGE_SIZES[0]) params.set("size", String(size));
  const pageNumber = pageParam(page);
  if (pageNumber) params.set("page", pageNumber);
  const text = params.toString();
  return text ? `/admin/products?${text}` : "/admin/products";
}

/** Whether anything narrows the list. */
export function hasSearch(filters: ProductFilters): boolean {
  return [filters.name, filters.shop, filters.itemId, filters.typeCode, filters.shopType, filters.status].some(Boolean);
}
