// The filters and the order of the admin's group list. This is the one place that reads and writes them.

import type { AdminTypeSort, AdminTypeSortColumn, AdminTypeStatus, TypeKind } from "@/types/api";
import { TYPE_KIND_LABEL, TYPE_STATUS_LABEL } from "./format";
import { choiceParam, listHref, pageParams, textParam, type AddressParams } from "./listAddress";
import { PAGE_SIZES } from "./paging";

export interface TypeFilters {
  /** Part of the name. */
  name: string;
  /** A whole group code. */
  code: string;
  /** Empty = both kinds. */
  kind: TypeKind | "";
  /** Empty = every status. */
  status: AdminTypeStatus | "";
  sort: AdminTypeSort;
  /** Counted from 0, as the backend does. */
  page: number;
  size: number;
}

export const NO_TYPE_FILTERS: TypeFilters = {
  name: "",
  code: "",
  kind: "",
  status: "",
  sort: "NAME_ASC",
  page: 0,
  size: PAGE_SIZES[0],
};

/** The direction a column starts with: names from the first letter, numbers from the largest. */
const FIRST_DIRECTION: Record<AdminTypeSortColumn, "ASC" | "DESC"> = { NAME: "ASC", ACTIVE: "DESC", VISIBLE: "DESC" };

const COLUMNS = Object.keys(FIRST_DIRECTION) as AdminTypeSortColumn[];
const SORTS = COLUMNS.flatMap((column): AdminTypeSort[] => [`${column}_ASC`, `${column}_DESC`]);

/** Reads the address or the search form; a value the page does not offer counts as not given. */
export function parseTypeFilters(params: AddressParams): TypeFilters {
  return {
    name: textParam(params, "name"),
    code: textParam(params, "code").toUpperCase(),
    kind: choiceParam(params, "kind", TYPE_KIND_LABEL),
    status: choiceParam(params, "status", TYPE_STATUS_LABEL),
    sort: SORTS.find((sort) => sort === textParam(params, "sort")) ?? NO_TYPE_FILTERS.sort,
    ...pageParams(params),
  };
}

export function typesHref({ page, size, sort, ...search }: TypeFilters): string {
  return listHref("/admin/types", { ...search, sort: sort === NO_TYPE_FILTERS.sort ? "" : sort }, { page, size });
}

/** Whether anything narrows the list. */
export function hasTypeSearch({ name, code, kind, status }: TypeFilters): boolean {
  return [name, code, kind, status].some(Boolean);
}

/** How the list is sorted by this column now (undefined = by another one), and the list a click on it asks for. */
export function sortBy(column: AdminTypeSortColumn, filters: TypeFilters) {
  const sorted = ({ [`${column}_ASC`]: "ascending", [`${column}_DESC`]: "descending" } as const)[filters.sort];
  const direction = sorted ? (sorted === "ascending" ? "DESC" : "ASC") : FIRST_DIRECTION[column];
  return { sorted, next: { ...filters, sort: `${column}_${direction}`, page: 0 } satisfies TypeFilters };
}
