// The filters of the admin's product list. This is the one place that reads and writes them.

import type { AdminProductStatus, ShopType } from "@/types/api";
import { SHOP_TYPE_LABEL, STATUS_LABEL } from "./format";
import { choiceParam, listHref, pageParams, textParam, type AddressParams } from "./listAddress";
import { PAGE_SIZES } from "./paging";

/** The admin's product list; the page of one item is under it. */
export const PRODUCTS_PATH = "/admin/products";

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

/** Only digits, and few enough to be a number the backend can hold. */
const ITEM_ID = /^\d{1,18}$/;

export function isItemId(text: string): boolean {
  return ITEM_ID.test(text);
}

/** Reads the address or the search form; a value the page does not offer counts as not given. */
export function parseProductFilters(params: AddressParams): ProductFilters {
  const itemId = textParam(params, "itemId");
  return {
    name: textParam(params, "name"),
    shop: textParam(params, "shop"),
    itemId: isItemId(itemId) ? itemId : "",
    typeCode: textParam(params, "typeCode").toUpperCase(),
    shopType: choiceParam(params, "shopType", SHOP_TYPE_LABEL),
    status: choiceParam(params, "status", STATUS_LABEL),
    ...pageParams(params),
  };
}

export function productsHref({ page, size, ...search }: ProductFilters): string {
  return listHref(PRODUCTS_PATH, search, { page, size });
}

/** Whether anything narrows the list. */
export function hasSearch(filters: ProductFilters): boolean {
  return [filters.name, filters.shop, filters.itemId, filters.typeCode, filters.shopType, filters.status].some(Boolean);
}
