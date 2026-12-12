import { Zap } from "lucide-react";
import Link from "next/link";

export const SITE_NAME = "Curated Picks";
export const SITE_TAGLINE = "เปรียบเทียบราคาสินค้าชนิดเดียวกันจากหลายร้าน";

/** The site's mark and name, linking home. Text takes the header's colour, so it works in both themes. */
export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20">
        <Zap className="size-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-xl font-bold leading-none tracking-tight">
          Curated <span className="text-amber-500">Picks</span>
        </span>
        <span className="mt-1 block text-xs opacity-60">{SITE_TAGLINE}</span>
      </span>
    </Link>
  );
}
