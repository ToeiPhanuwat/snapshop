import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { mutedText, panel, TONE } from "./productLook";

/** One way to narrow a list, with how many rows it leaves. */
export function FilterCard({
  href,
  chosen,
  label,
  count,
  tone,
  icon: Icon,
}: {
  href: string;
  chosen: boolean;
  label: string;
  count: number;
  tone: keyof typeof TONE;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={chosen ? "true" : undefined}
      className={`flex items-center gap-2.5 p-3 transition-colors hover:border-orange-500/60 light:hover:border-orange-500/60 ${panel} ${chosen ? "ring-2 ring-orange-500" : ""}`}
    >
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${TONE[tone]}`}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className={`block text-[11px] leading-tight ${mutedText}`}>{label}</span>
        <span className="block text-lg font-bold">{count.toLocaleString("th-TH")}</span>
      </span>
    </Link>
  );
}
