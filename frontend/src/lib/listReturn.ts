// How "back to the list" finds its way. Whether the entry before this one is the list is asked of the browser's own
// history, so it cannot send the shopper out of the site. Older browsers do not show their history; for them the
// address of the list a card was opened from is remembered, which keeps the filters.

let lastList: string | null = null;

export function rememberList(address: string | null): void {
  lastList = address;
}

export function rememberedList(): string | null {
  return lastList;
}

/** True only when going back one step lands on the home page. */
export function previousEntryIsList(): boolean {
  // Navigation API; missing in older browsers.
  const history = (window as { navigation?: { currentEntry: { index: number } | null; entries(): { url: string | null }[] } })
    .navigation;
  const index = history?.currentEntry?.index ?? 0;
  const before = index > 0 ? history?.entries()[index - 1]?.url : null;
  return !!before && new URL(before).pathname === "/";
}

/** A click that the browser handles itself: a new tab or window. */
export function opensElsewhere(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
}
