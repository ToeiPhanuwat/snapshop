"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { filtersHref, type HomeFilters } from "@/lib/homeFilters";

/**
 * Moves to the list with other filters. `shown` already holds the new choice while the list is loading, and
 * `pending` stays true until it has arrived, so controls can be disabled for exactly that long.
 */
export function useFilterNavigation(filters: HomeFilters) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(filters);

  /** `remember` adds the list to the browser history, so that Back returns to the one before. */
  function show(next: HomeFilters, { remember }: { remember: boolean }) {
    startTransition(() => {
      setShown(next);
      router[remember ? "push" : "replace"](filtersHref(next), { scroll: false });
    });
  }

  return { shown, pending, show };
}
