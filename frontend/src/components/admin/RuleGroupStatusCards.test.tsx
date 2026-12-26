import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { NO_RULE_GROUP_FILTERS } from "@/lib/ruleGroupFilters";
import { RuleGroupStatusCards } from "./RuleGroupStatusCards";

test("each status shows its count and narrows the list to it, from the first page", () => {
  render(<RuleGroupStatusCards counts={{ WAITING: 7, MERGEABLE: 1 }} filters={{ ...NO_RULE_GROUP_FILTERS, name: "a", status: "WAITING", page: 3 }} />);
  const cards = screen.getAllByRole("link");
  expect(cards.map((c) => [c.textContent, c.getAttribute("href"), c.getAttribute("aria-current")])).toEqual([
    ["ทั้งหมด8", "/admin/rule-groups?name=a", null],
    ["รอ REVIEW7", "/admin/rule-groups?name=a&status=WAITING", "true"],
    ["ยุบรวมได้1", "/admin/rule-groups?name=a&status=MERGEABLE", null],
  ]);
});
