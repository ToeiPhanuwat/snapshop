"use client";

import type { ReactNode } from "react";
import { announceFiltersReset } from "@/lib/filterReset";
import { NO_FILTERS } from "@/lib/homeFilters";
import { useFilterNavigation } from "./useFilterNavigation";

export function ResetFiltersButton({ children, className }: { children: ReactNode; className?: string }) {
  const { pending, show } = useFilterNavigation(NO_FILTERS);

  function reset() {
    announceFiltersReset();
    // The button only shows on a filtered list, so going to the unfiltered one is a change worth remembering.
    show(NO_FILTERS, { remember: true });
  }

  return (
    <button type="button" disabled={pending} onClick={reset} className={className}>
      {children}
    </button>
  );
}
