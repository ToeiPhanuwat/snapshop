// The address numbers pages from 1 (?page=2 is page 2); the backend counts from 0. Both directions live here.

/** How many rows an admin list can show at a time; the first is the usual number. */
export const PAGE_SIZES = [25, 50, 75, 100];

export function pageIndex(value: string | string[] | undefined): number {
  const number = typeof value === "string" ? Math.floor(Number(value)) : NaN;
  return number > 1 ? number - 1 : 0;
}

export function pageParam(index: number): string | undefined {
  return index > 0 ? String(index + 1) : undefined;
}
