import { describe, expect, test } from "vitest";
import { feedLoad, feedRun, feedState } from "@/test/fixtures";
import { feedHistoryHref, parseFeedHistoryFilters } from "./feedHistory";

const early = "2026-12-19T03:00:00Z";
const late = "2026-12-19T04:00:00Z";

describe("which history the feed page opens", () => {
  const opened = (state: Parameters<typeof feedState>[0], params = {}) => parseFeedHistoryFilters(params, feedState(state)).kind;

  test("the one of the job that was started last", () => {
    expect(opened({ lastLoad: feedLoad({ startedAt: late }), checks: [feedRun({ startedAt: early })] })).toBe("loads");
    expect(opened({ lastLoad: feedLoad({ startedAt: early }), checks: [feedRun({ startedAt: late })] })).toBe("checks");
  });

  test("the one there is, when only one kind of job has run", () => {
    expect(opened({ lastLoad: feedLoad() })).toBe("loads");
    expect(opened({ checks: [feedRun()] })).toBe("checks");
    expect(opened({})).toBe("checks");
  });

  test("the one the admin chose, whatever ran last", () => {
    expect(opened({ lastLoad: feedLoad() }, { kind: "checks" })).toBe("checks");
    expect(opened({ checks: [feedRun()] }, { kind: "loads" })).toBe("loads");
    expect(opened({ checks: [feedRun()] }, { kind: "nonsense" })).toBe("checks");
  });
});

describe("the address of a history", () => {
  test("reads back what it was made from", () => {
    const filters = { kind: "loads", page: 2, size: 50 } as const;
    expect(feedHistoryHref(filters)).toBe("/admin/feed?kind=loads&size=50&page=3");
    expect(parseFeedHistoryFilters({ kind: "loads", size: "50", page: "3" }, feedState())).toEqual(filters);
  });

  test("names the kind even of the first page, so that a job started meanwhile does not switch it", () => {
    expect(feedHistoryHref({ kind: "checks", page: 0, size: 25 })).toBe("/admin/feed?kind=checks");
  });
});
