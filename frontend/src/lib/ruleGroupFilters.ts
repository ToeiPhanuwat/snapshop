// The filters of the admin's review of rule groups. The backend sends every group there is to decide on, so this also
// does the filtering, counting and paging.

import type { RuleGroupReview } from "@/types/api";
import { RULE_GROUP_STATUS_LABEL } from "./format";
import { choiceParam, listHref, pageParams, textParam, type AddressParams } from "./listAddress";
import { PAGE_SIZES } from "./paging";

/** WAITING = has items waiting for review; MERGEABLE = none waits, but its name groups can still be merged. */
export type RuleGroupStatus = keyof typeof RULE_GROUP_STATUS_LABEL;

export interface RuleGroupFilters {
  /** Part of the name of the rule group or of one of its name groups. */
  name: string;
  /** The whole code of either. */
  code: string;
  /** Empty = both. */
  status: RuleGroupStatus | "";
  /** Counted from 0. */
  page: number;
  size: number;
}

export const NO_RULE_GROUP_FILTERS: RuleGroupFilters = { name: "", code: "", status: "", page: 0, size: PAGE_SIZES[0] };

/** Reads the address or the search form; a value the page does not offer counts as not given. */
export function parseRuleGroupFilters(params: AddressParams): RuleGroupFilters {
  return {
    name: textParam(params, "name"),
    code: textParam(params, "code").toUpperCase(),
    status: choiceParam(params, "status", RULE_GROUP_STATUS_LABEL),
    ...pageParams(params),
  };
}

export function ruleGroupsHref({ page, size, ...search }: RuleGroupFilters): string {
  return listHref("/admin/rule-groups", search, { page, size });
}

/** Whether anything narrows the list. */
export function hasRuleGroupSearch({ name, code, status }: RuleGroupFilters): boolean {
  return [name, code, status].some(Boolean);
}

export function ruleGroupStatus(group: RuleGroupReview): RuleGroupStatus {
  return group.pendingCount > 0 ? "WAITING" : "MERGEABLE";
}

/** One page of the groups found by name, those with items waiting first; the counts are of every status the search finds. */
export function listRuleGroups(all: RuleGroupReview[], { name, code, status, page, size }: RuleGroupFilters) {
  const found = all.filter((group) => {
    const named = [group, ...group.nameGroups];
    return (
      named.some((g) => g.name.toLowerCase().includes(name.toLowerCase())) && (!code || named.some((g) => g.code === code))
    );
  });
  const byStatus = Object.groupBy(found.sort((a, b) => a.name.localeCompare(b.name, "th")), ruleGroupStatus);
  const waiting = byStatus.WAITING ?? [];
  const mergeable = byStatus.MERGEABLE ?? [];
  const listed = status ? { WAITING: waiting, MERGEABLE: mergeable }[status] : [...waiting, ...mergeable];
  return {
    groups: listed.slice(page * size, (page + 1) * size),
    total: listed.length,
    counts: { WAITING: waiting.length, MERGEABLE: mergeable.length } satisfies Record<RuleGroupStatus, number>,
  };
}
