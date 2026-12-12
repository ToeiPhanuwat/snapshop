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

  function show(next: HomeFilters) {
    startTransition(() => {
      setShown(next);
      router.replace(filtersHref(next), { scroll: false });
    });
  }

  return { shown, pending, show };
}
