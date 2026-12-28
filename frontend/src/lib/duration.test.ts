import { describe, expect, test } from "vitest";
import { formatClock, formatDuration, minutesBetween } from "./duration";

describe("minutesBetween", () => {
  test("rounds to whole minutes and never goes below zero", () => {
    expect(minutesBetween("2026-12-28T08:00:00Z", "2026-12-28T13:12:20Z")).toBe(312);
    expect(minutesBetween("2026-12-28T08:00:00Z", "2026-12-28T08:00:40Z")).toBe(1);
    expect(minutesBetween("2026-12-28T08:00:00Z", "2026-12-28T07:00:00Z")).toBe(0);
  });
});

describe("formatDuration", () => {
  test.each([
    [0, "ไม่ถึง 1 นาที"],
    [1, "1 นาที"],
    [59, "59 นาที"],
    [60, "1 ชม."],
    [312, "5 ชม. 12 นาที"],
  ])("%i minutes is %s", (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

test("formatClock gives the time of day in Thailand", () => {
  expect(formatClock("2026-12-28T07:12:00Z")).toBe("14:12");
});
