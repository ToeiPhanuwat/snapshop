"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { rememberList } from "@/lib/listReturn";

/** A card's way to the comparison of one product type, in the same tab. */
export function CompareLink({ code, className, children }: { code: string; className: string; children: ReactNode }) {
  return (
    <Link
      href={`/types/${code}`}
      className={className}
      onClick={() => rememberList(window.location.pathname + window.location.search)}
    >
      {children}
    </Link>
  );
}
