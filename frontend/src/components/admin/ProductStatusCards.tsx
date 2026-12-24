import { Package } from "lucide-react";
import { STATUS_LABEL } from "@/lib/format";
import { productsHref, type ProductFilters } from "@/lib/productFilters";
import type { AdminProductStatus } from "@/types/api";
import { FilterCard } from "./FilterCard";
import { STATUS_LOOK } from "./productLook";

const STATUSES = Object.keys(STATUS_LOOK) as AdminProductStatus[];

/** How many of the items found are in each status; a card narrows the list to its status. */
export function ProductStatusCards({ counts, filters }: { counts: Record<AdminProductStatus, number>; filters: ProductFilters }) {
  const card = (status: AdminProductStatus | "") => ({
    href: productsHref({ ...filters, status, page: 0 }),
    chosen: filters.status === status,
  });
  const total = STATUSES.reduce((sum, status) => sum + counts[status], 0);
  return (
    <nav aria-label="กรองตามสถานะ" className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
      <FilterCard {...card("")} label="ทั้งหมด" count={total} tone="orange" icon={Package} />
      {STATUSES.map((s) => (
        <FilterCard key={s} {...card(s)} label={STATUS_LABEL[s]} count={counts[s]} {...STATUS_LOOK[s]} />
      ))}
    </nav>
  );
}
