import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { NO_RULE_GROUP_FILTERS } from "@/lib/ruleGroupFilters";
import { RuleGroupFilterBar } from "./RuleGroupFilterBar";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => push.mockReset());

test("searches by name and code from the first page, keeping the status and the page size", async () => {
  render(<RuleGroupFilterBar filters={{ ...NO_RULE_GROUP_FILTERS, name: "gel", status: "WAITING", page: 2, size: 50 }} />);
  expect(screen.getByRole("textbox", { name: "ชื่อกลุ่ม" })).toHaveValue("gel");
  await userEvent.type(screen.getByRole("textbox", { name: "รหัสกลุ่ม" }), "pt000012");
  await userEvent.click(screen.getByRole("button", { name: "ค้นหา" }));
  expect(push).toHaveBeenLastCalledWith("/admin/rule-groups?name=gel&code=PT000012&status=WAITING&size=50", { scroll: false });
});

test("clearing drops the filters and keeps the page size", async () => {
  render(<RuleGroupFilterBar filters={{ ...NO_RULE_GROUP_FILTERS, status: "WAITING", size: 50 }} />);
  await userEvent.click(screen.getByRole("button", { name: "ล้างค่าการค้นหา" }));
  expect(push).toHaveBeenLastCalledWith("/admin/rule-groups?size=50", { scroll: false });
});
