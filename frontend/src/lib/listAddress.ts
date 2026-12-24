// The admin's lists keep their filters in the address, so a filtered list can be reloaded and shared. This is how
// every list reads and writes them; which filters a list has is its own business.

import { PAGE_SIZES, pageIndex, pageParam } from "./paging";

export type AddressParams = Record<string, unknown>;

/** The longest text the backend accepts. */
const MAX_TEXT = 100;

/** A parameter as typed, without the spaces around it; a missing or repeated one is empty. */
export function textParam(params: AddressParams, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "";
}

/** One of the values that have a label; anything else counts as not given. */
export function choiceParam<T extends string>(params: AddressParams, key: string, labels: Record<T, string>): T | "" {
  const value = textParam(params, key);
  const offered = (text: string): text is T => Object.hasOwn(labels, text);
  return offered(value) ? value : "";
}

export function pageParams(params: AddressParams): { page: number; size: number } {
  const size = Number(textParam(params, "size"));
  return { page: pageIndex(textParam(params, "page")), size: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0] };
}

/** The address of a filtered list; empty filters, the first page and the usual page size are left out. */
export function listHref(path: string, search: Record<string, string>, { page, size }: { page: number; size: number }): string {
  const params = new URLSearchParams(Object.entries(search).filter(([, value]) => value));
  if (size !== PAGE_SIZES[0]) params.set("size", String(size));
  const pageNumber = pageParam(page);
  if (pageNumber) params.set("page", pageNumber);
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
