"use client";

import {
  hasRuleGroupSearch,
  NO_RULE_GROUP_FILTERS,
  parseRuleGroupFilters,
  ruleGroupsHref,
  type RuleGroupFilters,
} from "@/lib/ruleGroupFilters";
import { FilterForm, filterLabel } from "./FilterForm";

/** Finds a rule group by itself or by one of its name groups; the status is chosen on the cards. */
export function RuleGroupFilterBar({ filters }: { filters: RuleGroupFilters }) {
  const { name, code, status, size } = filters;
  return (
    <FilterForm
      applied={{ name, code }}
      filtered={hasRuleGroupSearch(filters)}
      searchHref={(fields) => ruleGroupsHref({ ...parseRuleGroupFilters(fields), status, size })}
      clearHref={ruleGroupsHref({ ...NO_RULE_GROUP_FILTERS, size })}
      className="lg:grid-cols-[2fr_1fr_auto]"
    >
      {(field) => (
        <>
          <label className={filterLabel}>
            ชื่อกลุ่ม
            <input {...field("name")} maxLength={100} placeholder="กลุ่มตามกฎ หรือกลุ่มตามชื่อ" />
          </label>
          <label className={filterLabel}>
            รหัสกลุ่ม
            <input {...field("code")} placeholder="PT000001" />
          </label>
        </>
      )}
    </FilterForm>
  );
}
