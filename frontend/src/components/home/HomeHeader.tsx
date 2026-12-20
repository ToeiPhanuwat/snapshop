"use client";

import { ArrowUpDown, Layers, Search } from "lucide-react";
import { useEffect, useRef, type FormEvent } from "react";
import { Brand } from "@/components/ui/Brand";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { onFiltersReset } from "@/lib/filterReset";
import { brandsIn, filtersHref, MAX_SEARCH, OFFER_CHOICES, SORT_CHOICES, sortChoice, sortFrom, type HomeFilters } from "@/lib/homeFilters";
import type { Category } from "@/types/api";
import { useFilterNavigation } from "./useFilterNavigation";

const TYPING_PAUSE_MS = 300;

const field =
  "w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 text-slate-100 outline-none transition-colors focus:border-amber-400 light:border-slate-200 light:bg-white light:text-slate-900";
const select = `${field} cursor-pointer appearance-none pl-3.5 pr-9 text-xs font-medium disabled:cursor-default disabled:opacity-60 sm:text-sm`;
const selectIcon = "pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400";

function pill(active: boolean): string {
  const look = active
    ? "border-amber-400 bg-amber-400 font-semibold text-slate-950"
    : "border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 light:border-slate-200 light:bg-white light:text-slate-700 light:hover:bg-slate-100";
  return `cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs transition-all disabled:cursor-default ${look}`;
}

const pillRow = "flex min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]";

/**
 * The home page's header: name, search, dropdowns, and the category buttons with the brands of the chosen category
 * below them. `total` is null while loading.
 */
export function HomeHeader({
  categories,
  filters,
  total,
}: {
  categories: Category[];
  filters: HomeFilters;
  total: number | null;
}) {
  const { shown, pending, show } = useFilterNavigation(filters);
  const brands = brandsIn(categories, shown.category);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(
    () =>
      onFiltersReset(() => {
        clearTimeout(timer.current);
        if (input.current) input.current.value = "";
      }),
    [],
  );

  // A search that came from elsewhere (back button, reset) is put in the box, but never over someone typing.
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) {
      input.current.value = filters.q;
    }
  }, [filters.q]);

  /** Every change takes the box's current text along and drops a search still waiting to run. */
  function go(change: Partial<HomeFilters>, remember = true) {
    clearTimeout(timer.current);
    const next = { ...shown, q: input.current?.value ?? shown.q, ...change, page: 0 };
    // Choosing what is already chosen must not leave an entry that Back would seem to ignore.
    show(next, { remember: remember && filtersHref(next) !== filtersHref(filters) });
  }

  function typed() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go({}, false), TYPING_PAUSE_MS);
  }

  function submitted(event: FormEvent) {
    event.preventDefault();
    go({}, false);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md light:border-slate-200 light:bg-white/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        <div className="order-1 min-w-0 flex-1 lg:flex-none">
          <Brand />
        </div>
        <div className="order-2 ml-auto lg:order-3 lg:ml-0">
          <ThemeToggle />
        </div>
        <form
          action="/"
          role="search"
          onSubmit={submitted}
          className="order-3 flex basis-full flex-col gap-2.5 sm:flex-row lg:order-2 lg:ml-auto lg:max-w-3xl lg:flex-1 lg:basis-0"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              ref={input}
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={MAX_SEARCH}
              onChange={typed}
              aria-label="ค้นหาชื่อสินค้าหรือหมวดหมู่"
              placeholder="ค้นหาชื่อสินค้า หรือ หมวดหมู่ (เช่น สกินแคร์, ไอที, ของใช้)..."
              className={`${field} pl-10 pr-4 text-sm placeholder:text-slate-500`}
            />
          </div>
          {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
          {filters.brand ? <input type="hidden" name="brand" value={filters.brand} /> : null}
          <div className="flex gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <select
                name="offers"
                aria-label="กรองตามจำนวนข้อเสนอ"
                value={shown.minOffers || ""}
                disabled={pending}
                onChange={(e) => go({ minOffers: Number(e.target.value) })}
                className={select}
              >
                <option value="">ข้อเสนอ: ทั้งหมด</option>
                {OFFER_CHOICES.map((n) => (
                  <option key={n} value={n}>
                    {n} ข้อเสนอขึ้นไป
                  </option>
                ))}
              </select>
              <Layers className={selectIcon} aria-hidden="true" />
            </div>
            <div className="relative flex-1 sm:flex-initial">
              <select
                name="sort"
                aria-label="เรียงลำดับตามราคา"
                value={sortChoice(shown.sort)}
                disabled={pending}
                onChange={(e) => go({ sort: sortFrom(e.target.value) })}
                className={select}
              >
                {SORT_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
              <ArrowUpDown className={selectIcon} aria-hidden="true" />
            </div>
          </div>
        </form>
        <div className="order-4 flex min-w-0 basis-full items-center justify-between gap-4 border-t border-slate-800/80 pt-3 light:border-slate-200">
          <div className={pillRow}>
            {[{ code: "", name: "ทุกหมวดหมู่" }, ...categories].map(({ code, name }) => (
              <button
                key={code}
                type="button"
                aria-pressed={shown.category === code}
                disabled={pending}
                onClick={() => go({ category: code, brand: "" })}
                className={pill(shown.category === code)}
              >
                {name}
              </button>
            ))}
          </div>
          {total === null ? null : (
            <span className="hidden whitespace-nowrap text-xs text-slate-400 sm:inline light:text-slate-500">
              พบ <strong className="font-bold text-amber-400 light:text-amber-600">{total}</strong> รายการ
            </span>
          )}
        </div>
        {brands.length === 0 ? null : (
          <div role="group" aria-label="แบรนด์" className={`order-5 basis-full ${pillRow}`}>
            {[{ code: "", name: "ทุกแบรนด์" }, ...brands].map(({ code, name }) => (
              <button
                key={code}
                type="button"
                aria-pressed={shown.brand === code}
                disabled={pending}
                onClick={() => go({ brand: code })}
                className={pill(shown.brand === code)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
