"use client";

import { SHOP_TYPE_LABEL } from "@/lib/format";
import { hasSearch, NO_PRODUCT_FILTERS, parseProductFilters, productsHref, type ProductFilters } from "@/lib/productFilters";
import { FilterForm, filterLabel } from "./FilterForm";

/** One field per column of the item list; the status is chosen on the cards. */
export function ProductFilterBar({ filters }: { filters: ProductFilters }) {
  const { name, itemId, typeCode, shop, shopType, status, size } = filters;
  return (
    <FilterForm
      applied={{ name, itemId, typeCode, shop, shopType }}
      filtered={hasSearch(filters)}
      searchHref={(fields) => productsHref({ ...parseProductFilters(fields), status, size })}
      clearHref={productsHref({ ...NO_PRODUCT_FILTERS, size })}
      className="lg:grid-cols-3 xl:grid-cols-[1.5fr_1.2fr_0.9fr_1.2fr_1fr_auto]"
    >
      {(field) => (
        <>
          <label className={filterLabel}>
            ชื่อสินค้า
            <input {...field("name")} maxLength={100} placeholder="เช่น lip mask" />
          </label>
          <label className={filterLabel}>
            รหัสสินค้า
            <input
              {...field("itemId")}
              inputMode="numeric"
              pattern="\s*[0-9]{1,18}\s*"
              title="ตัวเลขรหัสสินค้าทั้งหมด"
              placeholder="เช่น 41081624969"
            />
          </label>
          <label className={filterLabel}>
            รหัสกลุ่ม
            <input {...field("typeCode")} placeholder="PT000001" />
          </label>
          <label className={filterLabel}>
            ร้านค้า
            <input {...field("shop")} maxLength={100} placeholder="ชื่อร้าน" />
          </label>
          <label className={filterLabel}>
            ประเภทร้าน
            <select {...field("shopType")}>
              <option value="">ทั้งหมด</option>
              {Object.entries(SHOP_TYPE_LABEL).map(([value, label]) => (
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
