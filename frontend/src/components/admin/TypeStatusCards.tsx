import { Boxes } from "lucide-react";
import { TYPE_STATUS_LABEL } from "@/lib/format";
import { typesHref, type TypeFilters } from "@/lib/typeFilters";
import type { AdminTypeStatus } from "@/types/api";
import { FilterCard } from "./FilterCard";
import { TYPE_STATUS_LOOK } from "./productLook";

const STATUSES = Object.keys(TYPE_STATUS_LOOK) as AdminTypeStatus[];

/** How many of the groups found are in each status; a card narrows the list to its status. */
export function TypeStatusCards({ counts, filters }: { counts: Record<AdminTypeStatus, number>; filters: TypeFilters }) {
  const card = (status: AdminTypeStatus | "") => ({
    href: typesHref({ ...filters, status, page: 0 }),
    chosen: filters.status === status,
  });
  const total = STATUSES.reduce((sum, status) => sum + counts[status], 0);
  return (
    <nav aria-label="กรองตามการแสดงบนเว็บ" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <FilterCard {...card("")} label="ทั้งหมด" count={total} tone="orange" icon={Boxes} />
      {STATUSES.map((s) => (
        <FilterCard key={s} {...card(s)} label={TYPE_STATUS_LABEL[s]} count={counts[s]} {...TYPE_STATUS_LOOK[s]} />
      ))}
    </nav>
  );
}
