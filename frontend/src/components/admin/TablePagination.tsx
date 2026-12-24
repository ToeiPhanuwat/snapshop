import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { PAGE_SIZES } from "@/lib/paging";
import { mutedText, panel } from "./productLook";

const PAGES_OFFERED = 5;

type Paged = { page: number; size: number };

const step = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold";
const chosen = "bg-orange-500 text-white";
const other = "hover:bg-slate-800 light:hover:bg-slate-100";

function Arrow({ href, label, icon: Icon }: { href: string | null; label: string; icon: LucideIcon }) {
  const icon = <Icon className="size-4" aria-hidden="true" />;
  return href ? (
    <Link href={href} prefetch={false} aria-label={label} className={`${step} ${other}`}>
      {icon}
    </Link>
  ) : (
    <span className={`${step} opacity-30`}>{icon}</span>
  );
}

/**
 * Which rows are shown, and the pages around this one.
 *
 * @param href the address of the list with other filters
 */
export function TablePagination<F extends Paged>({
  filters,
  href,
  total,
  unit = "รายการ",
}: {
  filters: F;
  href: (filters: F) => string;
  total: number;
  unit?: string;
}) {
  const { page, size } = filters;
  const last = Math.max(0, Math.ceil(total / size) - 1);
  const first = Math.max(0, Math.min(page - 2, last - PAGES_OFFERED + 1));
  const pages = Array.from({ length: Math.min(PAGES_OFFERED, last + 1) }, (_, i) => first + i);
  const pageHref = (p: number) => href({ ...filters, page: p });
  const number = (n: number) => n.toLocaleString("th-TH");
  return (
    <div className={`flex flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row ${panel}`}>
      <p className={`text-sm ${mutedText}`}>
        กำลังแสดง {number(total === 0 ? 0 : page * size + 1)} - {number(Math.min(total, (page + 1) * size))} จากทั้งหมด{" "}
        {number(total)} {unit}
      </p>
      <nav aria-label="เปลี่ยนหน้า" className="flex items-center gap-1.5">
        <Arrow href={page > 0 ? pageHref(page - 1) : null} label="หน้าก่อนหน้า" icon={ChevronLeft} />
        {pages.map((p) => (
          <Link
            key={p}
            href={pageHref(p)}
            prefetch={false}
            aria-current={p === page ? "page" : undefined}
            className={`${step} ${p === page ? chosen : other}`}
          >
            {p + 1}
          </Link>
        ))}
        <Arrow href={page < last ? pageHref(page + 1) : null} label="หน้าถัดไป" icon={ChevronRight} />
      </nav>
    </div>
  );
}

export function PageSizeLinks<F extends Paged>({ filters, href }: { filters: F; href: (filters: F) => string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`text-xs ${mutedText}`}>แสดงต่อหน้า:</span>
      <div className="inline-flex rounded-xl border border-slate-700 bg-slate-800 p-1 light:border-slate-200 light:bg-slate-100">
        {PAGE_SIZES.map((size) => (
          <Link
            key={size}
            href={href({ ...filters, size, page: 0 })}
            scroll={false}
            prefetch={false}
            aria-current={size === filters.size ? "true" : undefined}
            className={`rounded-lg px-3 py-1 text-xs font-semibold ${size === filters.size ? chosen : mutedText}`}
          >
            {size}
          </Link>
        ))}
      </div>
    </div>
  );
}
