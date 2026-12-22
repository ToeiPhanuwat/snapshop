import { Package, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { STATUS_LABEL } from "@/lib/format";
import { productsHref, type ProductFilters } from "@/lib/productFilters";
import type { AdminProductStatus } from "@/types/api";
import { mutedText, panel, STATUS_LOOK, TONE } from "./productLook";

const STATUSES = Object.keys(STATUS_LOOK) as AdminProductStatus[];

/** How many of the items found are in each status; a card narrows the list to its status. */
export function ProductStatusCards({ counts, filters }: { counts: Record<AdminProductStatus, number>; filters: ProductFilters }) {
  const card = (status: AdminProductStatus | "", label: string, tone: keyof typeof TONE, Icon: LucideIcon, count: number) => {
    const chosen = filters.status === status;
    return (
      <Link
        key={status}
        href={productsHref({ ...filters, status, page: 0 })}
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
  };
  const total = STATUSES.reduce((sum, status) => sum + counts[status], 0);
  return (
    <nav aria-label="กรองตามสถานะ" className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
      {card("", "ทั้งหมด", "orange", Package, total)}
      {STATUSES.map((s) => card(s, STATUS_LABEL[s], STATUS_LOOK[s].tone, STATUS_LOOK[s].icon, counts[s]))}
    </nav>
  );
}
