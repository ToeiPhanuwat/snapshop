import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { startTransition } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { NO_TYPE_FILTERS } from "@/lib/typeFilters";
import { deferred } from "@/test/fixtures";
import { TypeFilterBar } from "./TypeFilterBar";

const push = vi.fn<(href: string, options: { scroll: boolean }) => void>();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const searchButton = () => screen.getByRole("button", { name: "ค้นหา" });
const clearButton = () => screen.getByRole("button", { name: "ล้างค่าการค้นหา" });
const FILTERED = { ...NO_TYPE_FILTERS, status: "HIDDEN", sort: "ACTIVE_DESC", page: 3, size: 50 } as const;

beforeEach(() => {
  push.mockReset();
});

test("searches each field on its own, from the first page, keeping status, order and page size", async () => {
  render(<TypeFilterBar filters={FILTERED} />);
  await userEvent.type(field("ชื่อกลุ่ม"), "lip mask");
  await userEvent.type(field("รหัสกลุ่ม"), " pt000113 ");
  await userEvent.selectOptions(field("ชนิด"), "กลุ่มตามกฎ");
  expect(push).not.toHaveBeenCalled();

  await userEvent.click(searchButton());
  expect(push).toHaveBeenCalledTimes(1);
  expect(push).toHaveBeenCalledWith(
    "/admin/types?name=lip+mask&code=PT000113&kind=RULE&status=HIDDEN&sort=ACTIVE_DESC&size=50",
    { scroll: false },
  );
});

test("the browser does not send the form itself, which would load the whole page again", () => {
  render(<TypeFilterBar filters={FILTERED} />);
  expect(fireEvent.submit(searchButton().closest("form")!)).toBe(false);
});

test("clearing empties the fields and the status, but keeps the order and the page size", async () => {
  render(<TypeFilterBar filters={{ ...FILTERED, name: "sun", kind: "NAME" }} />);
  expect(field("ชื่อกลุ่ม")).toHaveValue("sun");
  await userEvent.click(clearButton());
  expect(push).toHaveBeenCalledWith("/admin/types?sort=ACTIVE_DESC&size=50", { scroll: false });
  expect(field("ชื่อกลุ่ม")).toHaveValue("");
  expect(field("ชนิด")).toHaveValue("");
});

test("an order alone is nothing to clear, a chosen status is", () => {
  const { rerender } = render(<TypeFilterBar filters={{ ...NO_TYPE_FILTERS, sort: "NAME_DESC" }} />);
  expect(clearButton()).toBeDisabled();
  rerender(<TypeFilterBar filters={FILTERED} />);
  expect(clearButton()).toBeEnabled();
});

test("neither button can be pressed again until the list has arrived", async () => {
  const list = deferred<void>();
  // the router keeps the transition open until the new page is there
  push.mockImplementation(() => startTransition(() => list.promise));
  render(<TypeFilterBar filters={FILTERED} />);
  await act(async () => fireEvent.click(searchButton()));
  expect(searchButton()).toBeDisabled();
  expect(clearButton()).toBeDisabled();
  await act(async () => list.resolve());
  expect(searchButton()).toBeEnabled();
});
