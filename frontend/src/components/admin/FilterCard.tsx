import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { mutedText, panel, TONE } from "./productLook";

interface Face {
  label: string;
  count: number;
  tone: keyof typeof TONE;
  icon: LucideIcon;
}

/** One way to narrow a list, with how many rows it leaves. */
export function FilterCard({
  href,
  chosen,
  label,
  count,
  tone,
  icon,
}: Face & {
  href: string;
  chosen: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={chosen ? "true" : undefined}
      className={`flex p-3 ${filterCardFrame(chosen)}`}
    >
      <FilterCardFace label={label} count={count} tone={tone} icon={icon} />
    </Link>
  );
}

export const filterCardFrame = (chosen: boolean) =>
  `items-center gap-2.5 transition-colors hover:border-orange-500/60 light:hover:border-orange-500/60 ${panel} ${chosen ? "ring-2 ring-orange-500" : ""}`;

/** What a filter card shows, for a list that is narrowed without a link. */
export function FilterCardFace({ label, count, tone, icon: Icon, iconClassName = "flex" }: Face & { iconClassName?: string }) {
  return (
    <>
      <span className={`size-9 shrink-0 items-center justify-center rounded-xl border ${TONE[tone]} ${iconClassName}`}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className={`block text-[11px] leading-tight ${mutedText}`}>{label}</span>
        <span className="block text-lg font-bold">{count.toLocaleString("th-TH")}</span>
      </span>
    </>
  );
}
