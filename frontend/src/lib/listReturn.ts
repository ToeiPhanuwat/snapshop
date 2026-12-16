// Which comparisons this tab opened from the list. For those, "back to the list" can step back in history, which
// brings the filters and the scroll position with it. A reload or a link from elsewhere starts empty.

const openedFromList = new Set<string>();

export function rememberOpenedFromList(code: string): void {
  openedFromList.add(code);
}

export function wasOpenedFromList(code: string): boolean {
  return openedFromList.has(code);
}

/** A click that the browser handles itself: a new tab or window. */
export function opensElsewhere(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
}
