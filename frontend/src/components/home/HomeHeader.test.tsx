import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NO_FILTERS } from "@/lib/homeFilters";
import { MOCK_CATEGORIES } from "@/lib/mockCategories";
import { HomeHeader } from "./HomeHeader";
import { ResetFiltersButton } from "./ResetFiltersButton";

const replace = vi.fn<(href: string, options: { scroll: boolean }) => void>();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const search = () => screen.getByRole("searchbox");
const type = (text: string) => fireEvent.change(search(), { target: { value: text } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const params = () => Object.fromEntries(new URL(replace.mock.lastCall![0], "http://x").searchParams);

beforeEach(() => {
  vi.useFakeTimers();
  replace.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("HomeHeader", () => {
  test("shows how many products were found, once it is known", () => {
    const { container, rerender } = render(<HomeHeader filters={NO_FILTERS} total={null} />);
    expect(container).not.toHaveTextContent("รายการ");
    rerender(<HomeHeader filters={NO_FILTERS} total={7} />);
    expect(container).toHaveTextContent("พบ 7 รายการ");
  });

  test("searches by itself shortly after typing stops", async () => {
    render(<HomeHeader filters={NO_FILTERS} total={7} />);
    type("su");
    await wait(200);
    type("sun");
    await wait(299);
    expect(replace).not.toHaveBeenCalled();
    await wait(1);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/?q=sun", { scroll: false });
  });

  test("Enter searches at once and only once", async () => {
    render(<HomeHeader filters={NO_FILTERS} total={7} />);
    type("sun");
    await act(async () => fireEvent.submit(screen.getByRole("search")));
    await wait(1000);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  test("the two dropdowns filter and sort, keeping the search", async () => {
    render(<HomeHeader filters={{ ...NO_FILTERS, q: "sun", page: 2 }} total={7} />);
    await act(async () =>
      fireEvent.change(screen.getByRole("combobox", { name: "กรองตามจำนวนข้อเสนอ" }), { target: { value: "2" } }),
    );
    expect(params()).toEqual({ q: "sun", offers: "2" });
    await act(async () =>
      fireEvent.change(screen.getByRole("combobox", { name: "เรียงลำดับตามราคา" }), { target: { value: "price-desc" } }),
    );
    expect(params()).toEqual({ q: "sun", sort: "price-desc" });
  });

  test("the category buttons pick one category and mark the current one", async () => {
    render(<HomeHeader filters={NO_FILTERS} total={7} />);
    expect(screen.getByRole("button", { name: "ทุกหมวดหมู่" })).toHaveAttribute("aria-pressed", "true");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: MOCK_CATEGORIES[2] })));
    expect(params()).toEqual({ category: MOCK_CATEGORIES[2] });
  });

  test("shows a search that came from elsewhere, such as a reset", () => {
    const { rerender } = render(<HomeHeader filters={{ ...NO_FILTERS, q: "sun" }} total={1} />);
    expect(search()).toHaveValue("sun");
    rerender(<HomeHeader filters={NO_FILTERS} total={7} />);
    expect(search()).toHaveValue("");
  });

  test("does not overwrite what is being typed", () => {
    const { rerender } = render(<HomeHeader filters={NO_FILTERS} total={7} />);
    search().focus();
    type("sunsc");
    rerender(<HomeHeader filters={{ ...NO_FILTERS, q: "sun" }} total={1} />);
    expect(search()).toHaveValue("sunsc");
  });
});

describe("ResetFiltersButton", () => {
  test("goes back to the unfiltered home page", async () => {
    render(<ResetFiltersButton>ล้างตัวกรอง</ResetFiltersButton>);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "ล้างตัวกรอง" })));
    expect(replace).toHaveBeenCalledWith("/", { scroll: false });
  });
});
