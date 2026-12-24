"use client";

import { TYPE_KIND_LABEL } from "@/lib/format";
import { hasTypeSearch, NO_TYPE_FILTERS, parseTypeFilters, typesHref, type TypeFilters } from "@/lib/typeFilters";
import { FilterForm, filterLabel } from "./FilterForm";

/** One field per column of the group list; the status is chosen on the cards, the order on the headings. */
export function TypeFilterBar({ filters }: { filters: TypeFilters }) {
  const { name, code, kind, status, sort, size } = filters;
  return (
    <FilterForm
      applied={{ name, code, kind }}
      filtered={hasTypeSearch(filters)}
      searchHref={(fields) => typesHref({ ...parseTypeFilters(fields), status, sort, size })}
      clearHref={typesHref({ ...NO_TYPE_FILTERS, sort, size })}
      className="lg:grid-cols-[2fr_1fr_1fr_auto]"
    >
      {(field) => (
        <>
          <label className={filterLabel}>
            ชื่อกลุ่ม
            <input {...field("name")} maxLength={100} placeholder="เช่น lip mask" />
          </label>
          <label className={filterLabel}>
            รหัสกลุ่ม
            <input {...field("code")} placeholder="PT000001" />
          </label>
          <label className={filterLabel}>
            ชนิด
            <select {...field("kind")}>
              <option value="">ทั้งหมด</option>
              {Object.entries(TYPE_KIND_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </FilterForm>
  );
}
