// How "back to the list" finds its way. Whether the entry before this one is the list is asked of the browser's own
// history, so it cannot send the visitor out of the site. Older browsers do not show their history; for them the
// address of the list a page was opened from is remembered, which keeps the filters.
// A list is named by its path: the shoppers' is "/", and the admin's product list has a memory of its own.

const SHOPPERS_LIST = "/";

const lastLists = new Map<string, string | null>();

export function rememberList(address: string | null, list = SHOPPERS_LIST): void {
  lastLists.set(list, address);
}

export function rememberedList(list = SHOPPERS_LIST): string | null {
  return lastLists.get(list) ?? null;
}

/** True only when going back one step lands on the list. */
export function previousEntryIsList(list = SHOPPERS_LIST): boolean {
  // Navigation API; missing in older browsers.
  const history = (window as { navigation?: { currentEntry: { index: number } | null; entries(): { url: string | null }[] } })
    .navigation;
  const index = history?.currentEntry?.index ?? 0;
  const before = index > 0 ? history?.entries()[index - 1]?.url : null;
  return !!before && new URL(before).pathname === list;
}

/** A click that the browser handles itself: a new tab or window. */
export function opensElsewhere(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
}
