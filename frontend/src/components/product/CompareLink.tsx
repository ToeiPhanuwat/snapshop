"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { opensElsewhere, rememberOpenedFromList } from "@/lib/listReturn";

/** A card's way to the comparison of one product type, in the same tab. */
export function CompareLink({ code, className, children }: { code: string; className: string; children: ReactNode }) {
  return (
    <Link
      href={`/types/${code}`}
      className={className}
      onClick={(event) => {
        if (!opensElsewhere(event)) rememberOpenedFromList(code);
      }}
    >
      {children}
    </Link>
  );
}
