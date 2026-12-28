import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PAGE_SIZES } from "@/lib/paging";
import { mutedText, panel } from "./productLook";

const PAGES_OFFERED = 5;

type Paged = { page: number; size: number };

const step = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold";
const chosen = "bg-orange-500 text-white";
const other = "hover:bg-slate-800 light:hover:bg-slate-100";

/** How a list gets to other filters: by an address of its own, or in the browser alone. */
type Way<F> = { href: (filters: F) => string } | { onChange: (filters: F) => void };

function Choice<F>({
  way,
  to,
  scroll,
  ...rest
}: {
  way: Way<F>;
  to: F;
  /** Whether a link goes to the top of the page. */
  scroll?: boolean;
  className: string;
  "aria-label"?: string;
  "aria-current"?: "page" | "true";
  children: ReactNode;
}) {
  return "href" in way ? (
    <Link href={way.href(to)} scroll={scroll} prefetch={false} {...rest} />
  ) : (
    <button type="button" onClick={() => way.onChange(to)} {...rest} className={`cursor-pointer ${rest.className}`} />
  );
}

function Arrow<F>({ way, to, label, icon: Icon }: { way: Way<F>; to: F | null; label: string; icon: LucideIcon }) {
  const icon = <Icon className="size-4" aria-hidden="true" />;
  return to ? (
    <Choice way={way} to={to} aria-label={label} className={`${step} ${other}`}>
      {icon}
    </Choice>
  ) : (
    <span className={`${step} opacity-30`}>{icon}</span>
  );
}

/** Which rows are shown, and the pages around this one. */
export function TablePagination<F extends Paged>({ filters, total, unit = "รายการ", ...way }: { filters: F; total: number; unit?: string } & Way<F>) {
  const { page, size } = filters;
  const last = Math.max(0, Math.ceil(total / size) - 1);
  const first = Math.max(0, Math.min(page - 2, last - PAGES_OFFERED + 1));
  const pages = Array.from({ length: Math.min(PAGES_OFFERED, last + 1) }, (_, i) => first + i);
  const onPage = (p: number): F => ({ ...filters, page: p });
  const number = (n: number) => n.toLocaleString("th-TH");
  return (
    <div className={`flex flex-col items-center justify-between gap-3 px-4 py-3.5 sm:flex-row ${panel}`}>
      <p className={`text-sm ${mutedText}`}>
        กำลังแสดง {number(total === 0 ? 0 : page * size + 1)} - {number(Math.min(total, (page + 1) * size))} จากทั้งหมด{" "}
        {number(total)} {unit}
      </p>
      <nav aria-label="เปลี่ยนหน้า" className="flex items-center gap-1.5">
        <Arrow way={way} to={page > 0 ? onPage(page - 1) : null} label="หน้าก่อนหน้า" icon={ChevronLeft} />
        {pages.map((p) => (
          <Choice
            key={p}
            way={way}
            to={onPage(p)}
            aria-current={p === page ? "page" : undefined}
            className={`${step} ${p === page ? chosen : other}`}
          >
            {p + 1}
          </Choice>
        ))}
        <Arrow way={way} to={page < last ? onPage(page + 1) : null} label="หน้าถัดไป" icon={ChevronRight} />
      </nav>
    </div>
  );
}

export function PageSizeLinks<F extends Paged>({ filters, ...way }: { filters: F } & Way<F>) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`text-xs ${mutedText}`}>แสดงต่อหน้า:</span>
      <div className="inline-flex rounded-xl border border-slate-700 bg-slate-800 p-1 light:border-slate-200 light:bg-slate-100">
        {PAGE_SIZES.map((size) => (
          <Choice
            key={size}
            way={way}
            to={{ ...filters, size, page: 0 }}
            scroll={false}
            aria-current={size === filters.size ? "true" : undefined}
            className={`rounded-lg px-3 py-1 text-xs font-semibold ${size === filters.size ? chosen : mutedText}`}
          >
            {size}
          </Choice>
        ))}
      </div>
    </div>
  );
}
