// The address numbers pages from 1 (?page=2 is page 2); the backend counts from 0. Both directions live here.

export function pageIndex(value: string | string[] | undefined): number {
  const number = typeof value === "string" ? Math.floor(Number(value)) : NaN;
  return number > 1 ? number - 1 : 0;
}

export function pageParam(index: number): string | undefined {
  return index > 0 ? String(index + 1) : undefined;
}
