import { ListChecks } from "lucide-react";
import { RULE_GROUP_STATUS_LABEL } from "@/lib/format";
import { ruleGroupsHref, type RuleGroupFilters, type RuleGroupStatus } from "@/lib/ruleGroupFilters";
import { FilterCard } from "./FilterCard";
import { RULE_GROUP_STATUS_LOOK } from "./productLook";

const STATUSES = Object.keys(RULE_GROUP_STATUS_LOOK) as RuleGroupStatus[];

/** How many of the groups found are in each status; a card narrows the list to its status. */
export function RuleGroupStatusCards({ counts, filters }: { counts: Record<RuleGroupStatus, number>; filters: RuleGroupFilters }) {
  const card = (status: RuleGroupStatus | "") => ({
    href: ruleGroupsHref({ ...filters, status, page: 0 }),
    chosen: filters.status === status,
  });
  return (
    <nav aria-label="กรองตามสถานะ" className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <FilterCard {...card("")} label="ทั้งหมด" count={counts.WAITING + counts.MERGEABLE} tone="orange" icon={ListChecks} />
      {STATUSES.map((s) => (
        <FilterCard key={s} {...card(s)} label={RULE_GROUP_STATUS_LABEL[s]} count={counts[s]} {...RULE_GROUP_STATUS_LOOK[s]} />
      ))}
    </nav>
  );
}
