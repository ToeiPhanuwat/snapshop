"use client";

import type { ReactNode } from "react";
import { NO_FILTERS } from "@/lib/homeFilters";
import { useFilterNavigation } from "./useFilterNavigation";

export function ResetFiltersButton({ children, className }: { children: ReactNode; className?: string }) {
  const { pending, show } = useFilterNavigation(NO_FILTERS);
  return (
    <button type="button" disabled={pending} onClick={() => show(NO_FILTERS)} className={className}>
      {children}
    </button>
  );
}
