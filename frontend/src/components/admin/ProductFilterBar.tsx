"use client";

import { FilterX, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { SHOP_TYPE_LABEL } from "@/lib/format";
import { hasSearch, NO_PRODUCT_FILTERS, parseProductFilters, productsHref, type ProductFilters } from "@/lib/productFilters";
import { inputBox, mutedText, outlineButton, panel, primaryButton } from "./productLook";

/** The part of the filters typed here; the status is chosen on the cards. */
type Fields = Record<"name" | "itemId" | "typeCode" | "shop" | "shopType", string>;

const fieldsOf = ({ name, itemId, typeCode, shop, shopType }: ProductFilters): Fields => ({ name, itemId, typeCode, shop, shopType });
const label = `block min-w-0 text-xs ${mutedText}`;
const input = `mt-1 block h-10 w-full ${inputBox}`;

/** One field per column; nothing is searched until the admin asks for it. */
export function ProductFilterBar({ filters }: { filters: ProductFilters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const applied = fieldsOf(filters);
  const [fields, setFields] = useState(applied);
  const [shownFor, setShownFor] = useState(applied);
  // Another search arrived (a link to a group, Back): show it. A new status or page leaves what is being typed alone.
  if (JSON.stringify(shownFor) !== JSON.stringify(applied)) {
    setShownFor(applied);
    setFields(applied);
  }

  const show = (next: ProductFilters) => startTransition(() => router.push(productsHref(next), { scroll: false }));
  const search = (event: FormEvent) => {
    event.preventDefault();
    const { status, size } = filters;
    show({ ...parseProductFilters(fields), status, size });
  };
  const clear = () => {
    setFields(fieldsOf(NO_PRODUCT_FILTERS));
    show({ ...NO_PRODUCT_FILTERS, size: filters.size });
  };
  const text = (name: keyof Fields) => ({
    name,
    value: fields[name],
    onChange: (event: { target: { value: string } }) => setFields({ ...fields, [name]: event.target.value }),
    className: input,
  });
  const nothingToClear = !hasSearch(filters) && Object.values(fields).every((value) => !value);

  return (
    <form
      onSubmit={search}
      className={`grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.5fr_1.2fr_0.9fr_1.2fr_1fr_auto] ${panel}`}
    >
      <label className={label}>
        ชื่อสินค้า
        <input {...text("name")} maxLength={100} placeholder="เช่น lip mask" />
      </label>
      <label className={label}>
        รหัสสินค้า
        <input
          {...text("itemId")}
          inputMode="numeric"
          pattern="\s*[0-9]{1,18}\s*"
          title="ตัวเลขรหัสสินค้าทั้งหมด"
          placeholder="เช่น 41081624969"
        />
      </label>
      <label className={label}>
        รหัสกลุ่ม
        <input {...text("typeCode")} placeholder="PT000001" />
      </label>
      <label className={label}>
        ร้านค้า
        <input {...text("shop")} maxLength={100} placeholder="ชื่อร้าน" />
      </label>
      <label className={label}>
        ประเภทร้าน
        <select {...text("shopType")}>
          <option value="">ทั้งหมด</option>
          {Object.entries(SHOP_TYPE_LABEL).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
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
