"use client";

import { FilterX, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { inputBox, mutedText, outlineButton, panel, primaryButton } from "./productLook";

export const filterLabel = `block min-w-0 text-xs ${mutedText}`;

type Fields = Record<string, string>;

/** What ties an input or a select to one of the form's fields. */
type FieldProps = (name: string) => {
  name: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  className: string;
};

/**
 * The search fields above an admin list; nothing is searched until the admin asks for it.
 *
 * @param applied    the fields as the address has them
 * @param filtered   whether anything narrows the list now, also outside these fields
 * @param searchHref the list these fields ask for
 * @param clearHref  the list without any filter
 */
export function FilterForm({
  applied,
  filtered,
  searchHref,
  clearHref,
  className,
  children,
}: {
  applied: Fields;
  filtered: boolean;
  searchHref: (fields: Fields) => string;
  clearHref: string;
  className: string;
  children: (field: FieldProps) => ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fields, setFields] = useState(applied);
  const [shownFor, setShownFor] = useState(applied);
  // Another search arrived (a link to a group, Back): show it. A new status or page leaves what is being typed alone.
  if (JSON.stringify(shownFor) !== JSON.stringify(applied)) {
    setShownFor(applied);
    setFields(applied);
  }

  const show = (href: string) => startTransition(() => router.push(href, { scroll: false }));
  const search = (event: FormEvent) => {
    event.preventDefault();
    show(searchHref(fields));
  };
  const clear = () => {
    setFields(Object.fromEntries(Object.keys(fields).map((name) => [name, ""])));
    show(clearHref);
  };
  const field: FieldProps = (name) => ({
    name,
    value: fields[name],
    onChange: (event) => setFields({ ...fields, [name]: event.target.value }),
    className: `mt-1 block h-10 w-full ${inputBox}`,
  });
  const nothingToClear = !filtered && Object.values(fields).every((value) => !value);

  return (
    <form onSubmit={search} className={`grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 ${className} ${panel}`}>
      {children(field)}
      <div className="flex items-end gap-2">
        <button disabled={pending} className={`flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm ${primaryButton}`}>
          <Search className="size-4" aria-hidden="true" />
          ค้นหา
        </button>
        <button
          type="button"
          onClick={clear}
          disabled={pending || nothingToClear}
          aria-label="ล้างค่าการค้นหา"
          title="ล้างค่าการค้นหา"
          className={`flex size-10 shrink-0 items-center justify-center ${outlineButton}`}
        >
          <FilterX className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
