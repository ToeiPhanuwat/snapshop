import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { feedRun } from "@/test/fixtures";
import { LastChecks } from "./LastChecks";

test("sums up the last check that ended, above the running one's place in the list", () => {
  const runs = [
    feedRun({ runId: 3, outcome: "RUNNING", finishedAt: null, requestedCount: 63, foundCount: 0 }),
    feedRun({ runId: 2, requestedCount: 40, foundCount: 38 }),
    feedRun({ runId: 1, outcome: "FAILED", message: "หลุด" }),
  ];
  render(<LastChecks checks={runs} />);
  expect(screen.getByText(/^เช็คล่าสุด .* เจอ 38 จาก 40 รายการ$/)).toBeInTheDocument();
  const [running, done, failed, all] = screen.getAllByRole("listitem", { hidden: true });
  expect(running).toHaveTextContent(/กำลังทำ.*หา 63 รายการ/);
  expect(done).toHaveTextContent(/เสร็จ.*เจอ 38 จาก 40/);
  expect(failed).toHaveTextContent("ล้มเหลว");
  expect(all.querySelector("a")).toHaveAttribute("href", "/admin/feed?kind=checks");
});

test("says how the last check failed", () => {
  render(<LastChecks checks={[feedRun({ outcome: "FAILED", message: "แอปหยุดกลางทาง" })]} />);
  expect(screen.getByText(/^เช็คล่าสุด .* ล้มเหลว แอปหยุดกลางทาง$/)).toBeInTheDocument();
});

test("shows nothing before the first check has ended", () => {
  const { container, rerender } = render(<LastChecks checks={[]} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<LastChecks checks={[feedRun({ outcome: "RUNNING" })]} />);
  expect(container).toBeEmptyDOMElement();
});
