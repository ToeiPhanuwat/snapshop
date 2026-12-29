import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { getReviewCounts } from "@/lib/api/admin";
import { MenuCount } from "./MenuCount";

vi.mock("@/lib/api/admin", () => ({ getReviewCounts: vi.fn() }));

const log = vi.spyOn(console, "error");
const counts = { items: 3, ruleGroups: 1204, ruleGroupItems: 2000, mergeableRuleGroups: 5, imageGroups: 18 };

beforeEach(() => {
  log.mockReset().mockReturnValue(undefined);
});

test("shows how much waits, and says so to a screen reader", async () => {
  vi.mocked(getReviewCounts).mockResolvedValue(counts);
  render(
    <>
      {await MenuCount({ of: "items" })}
      {await MenuCount({ of: "ruleGroups" })}
      {await MenuCount({ of: "imageGroups" })}
    </>,
  );
  expect(screen.getByText("3")).toHaveTextContent("รอตรวจ 3");
  expect(screen.getByText("1,204")).toHaveTextContent("รอตรวจ 1,204");
  expect(screen.getByText("18")).toHaveTextContent("รอตรวจ 18");
});

test("shows nothing when nothing waits", async () => {
  vi.mocked(getReviewCounts).mockResolvedValue({ ...counts, items: 0 });
  expect(await MenuCount({ of: "items" })).toBeNull();
});

test("shows nothing for the one count that cannot be read", async () => {
  vi.mocked(getReviewCounts).mockResolvedValue({ ...counts, imageGroups: null });
  expect(await MenuCount({ of: "imageGroups" })).toBeNull();
  render(await MenuCount({ of: "items" }));
  expect(screen.getByText("3")).toBeInTheDocument();
});

test("a menu without its counts is still a menu: a failure shows nothing and is logged", async () => {
  const failure = new Error("Backend 500");
  vi.mocked(getReviewCounts).mockRejectedValue(failure);
  expect(await MenuCount({ of: "items" })).toBeNull();
  expect(log).toHaveBeenCalledWith(failure);
});
