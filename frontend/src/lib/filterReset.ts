// The reset buttons sit in the page body, the search box in the header. A reset tells the header through here,
// so that a search still waiting to run is dropped instead of bringing the old text back.

const listeners = new Set<() => void>();

/** Calls `listener` on every reset until the returned function is called. */
export function onFiltersReset(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceFiltersReset(): void {
  listeners.forEach((listener) => listener());
}
