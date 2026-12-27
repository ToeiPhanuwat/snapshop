// @vitest-environment node
import { describe, expect, test } from "vitest";
import { ruleGroup } from "@/test/fixtures";
import {
  hasRuleGroupSearch,
  listRuleGroups,
  NO_RULE_GROUP_FILTERS,
  parseRuleGroupFilters,
  ruleGroupsHref,
  type RuleGroupFilters,
} from "./ruleGroupFilters";

const params = (href: string) => Object.fromEntries(new URL(href, "http://x").searchParams);

describe("the address", () => {
  test("without filters is the bare page: every group, 25 at a time", () => {
    expect(parseRuleGroupFilters({})).toEqual(NO_RULE_GROUP_FILTERS);
    expect(NO_RULE_GROUP_FILTERS.size).toBe(25);
    expect(ruleGroupsHref(NO_RULE_GROUP_FILTERS)).toBe("/admin/rule-groups");
  });

  test("read back gives the same filters", () => {
    const filters: RuleGroupFilters = { name: "ครีม & เจล", code: "PT000001", status: "MERGEABLE", page: 4, size: 100 };
    expect(parseRuleGroupFilters(params(ruleGroupsHref(filters)))).toEqual(filters);
  });

  test("a code may be typed in small letters, and a status the page does not offer counts as not given", () => {
    expect(parseRuleGroupFilters({ code: " pt000113 ", status: "OK" })).toEqual({ ...NO_RULE_GROUP_FILTERS, code: "PT000113" });
  });
});

test("hasRuleGroupSearch is about what narrows the list, not about its pages", () => {
  expect(hasRuleGroupSearch({ ...NO_RULE_GROUP_FILTERS, page: 2, size: 100 })).toBe(false);
  for (const narrowed of [{ name: "a" }, { code: "PT000001" }, { status: "WAITING" }] as const) {
    expect(hasRuleGroupSearch({ ...NO_RULE_GROUP_FILTERS, ...narrowed })).toBe(true);
  }
});

describe("listRuleGroups", () => {
  const cushion = ruleGroup({ code: "PT000130", name: "Acne Cushion", pendingCount: 0, nameGroups: [] });
  const gel = ruleGroup({ code: "PT000003", name: "Aqua Gel", pendingCount: 2 });
  const zinc = ruleGroup({ code: "PT000150", name: "Zinc", pendingCount: 1, nameGroups: [] });
  const all = [cushion, gel, zinc];
  const list = (filters: Partial<RuleGroupFilters> = {}) => {
    const { groups, total, counts } = listRuleGroups(all, { ...NO_RULE_GROUP_FILTERS, ...filters });
    return { names: groups.map((g) => g.name), total, counts };
  };

  test("sorts by name whatever the letter case, as capitals come before all small letters in the backend's order", () => {
    const names = ["Dr.PONG BEAUTY", "Dr.PONG Zinc", "Dr.PONG activeIN"];
    const { groups } = listRuleGroups(names.map((name) => ruleGroup({ name })), NO_RULE_GROUP_FILTERS);
    expect(groups.map((g) => g.name)).toEqual(["Dr.PONG activeIN", "Dr.PONG BEAUTY", "Dr.PONG Zinc"]);
  });

  test("puts the groups with items waiting first", () => {
    expect(list()).toEqual({ names: ["Aqua Gel", "Zinc", "Acne Cushion"], total: 3, counts: { WAITING: 2, MERGEABLE: 1 } });
  });

  test("a status narrows the list but not the counts, which say what the other status would give", () => {
    expect(list({ status: "MERGEABLE" })).toEqual({ names: ["Acne Cushion"], total: 1, counts: { WAITING: 2, MERGEABLE: 1 } });
    expect(list({ status: "WAITING" }).names).toEqual(["Aqua Gel", "Zinc"]);
  });

  test.each([
    ["part of the rule group's name, in any letter case", { name: "CUSH" }, ["Acne Cushion"]],
    ["part of the name of one of its name groups", { name: "gel x6" }, ["Aqua Gel"]],
    ["the rule group's code", { code: "PT000150" }, ["Zinc"]],
    ["the code of one of its name groups", { code: "PT000012" }, ["Aqua Gel"]],
    ["only a whole code", { code: "PT0000" }, []],
    ["both the name and the code", { name: "zinc", code: "PT000012" }, []],
  ])("finds by %s", (_, filters, names) => {
    expect(list(filters)).toMatchObject({ names, total: names.length });
  });

  test("counts only what the search finds", () => {
    expect(list({ name: "gel" }).counts).toEqual({ WAITING: 1, MERGEABLE: 0 });
  });

  test("gives one page and how many there are in all", () => {
    expect(list({ size: 2 })).toMatchObject({ names: ["Aqua Gel", "Zinc"], total: 3 });
    expect(list({ size: 2, page: 1 })).toMatchObject({ names: ["Acne Cushion"], total: 3 });
    expect(list({ size: 2, page: 2 })).toMatchObject({ names: [], total: 3 });
  });
});
