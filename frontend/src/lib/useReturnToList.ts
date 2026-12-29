"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { opensElsewhere, previousEntryIsList, rememberedList } from "./listReturn";

/** What a link back to a list needs: it steps back to the list as it was left, else it opens the list. */
export function useReturnToList(list: string): { href: string; onClick: (event: MouseEvent) => void } {
  const router = useRouter();
  return {
    href: rememberedList(list) ?? list,
    onClick: (event) => {
      if (opensElsewhere(event) || !previousEntryIsList(list)) return;
      event.preventDefault();
      router.back();
    },
  };
}
