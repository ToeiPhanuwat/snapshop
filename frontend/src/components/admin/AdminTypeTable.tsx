import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { TYPE_KIND_LABEL, TYPE_STATUS_LABEL } from "@/lib/format";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import { sortBy, typesHref, type TypeFilters } from "@/lib/typeFilters";
import type { AdminProductType, AdminTypeSortColumn } from "@/types/api";
import { AdminTable, EmptyList, headingCell } from "./AdminTable";
import { codeChip, KIND_TONE, mutedText, pill, TONE, TYPE_STATUS_LOOK } from "./productLook";

const cell = "px-4 py-3.5";
const ARROW = { ascending: ArrowUp, descending: ArrowDown };

/** A heading that sorts the list by its column; a second click turns the order around. */
function SortHeading({ column, filters, children }: { column: AdminTypeSortColumn; filters: TypeFilters; children: ReactNode }) {
  const { sorted, next } = sortBy(column, filters);
  const Arrow = sorted ? ARROW[sorted] : ArrowUpDown;
  return (
    <th className={headingCell} aria-sort={sorted}>
      <Link
        href={typesHref(next)}
        scroll={false}
        prefetch={false}
        title="กดเพื่อเรียงตามคอลัมน์นี้ กดซ้ำเพื่อสลับทิศ"
        className={`inline-flex items-center gap-1 hover:text-orange-400 light:hover:text-orange-600 ${sorted ? "text-orange-400 light:text-orange-700" : ""}`}
      >
        {children}
        <Arrow className={`size-3 ${sorted ? "" : "opacity-50"}`} aria-hidden="true" />
      </Link>
    </th>
  );
}

function Count({ value }: { value: number }) {
  return (
    <td className={`${cell} text-right text-sm ${value === 0 ? mutedText : "font-bold"}`}>{value.toLocaleString("th-TH")}</td>
  );
}

export function AdminTypeTable({ types, filters }: { types: AdminProductType[]; filters: TypeFilters }) {
  if (types.length === 0) {
    return <EmptyList text="ไม่พบกลุ่มที่ตรงกับเงื่อนไข" />;
  }
  return (
    <AdminTable
      headings={
        <>
          <SortHeading column="NAME" filters={filters}>
            ชื่อกลุ่ม
          </SortHeading>
          <th className={headingCell}>ชนิด</th>
          <SortHeading column="ACTIVE" filters={filters}>
            รายการปัจจุบัน
          </SortHeading>
          <SortHeading column="VISIBLE" filters={filters}>
            แสดงได้
          </SortHeading>
          <th className={headingCell}>ฝั่ง user</th>
        </>
      }
    >
      <tbody>
        {types.map((t) => (
          <tr
            key={t.code}
            className="border-b border-slate-800 last:border-0 hover:bg-slate-800/40 light:border-slate-100 light:hover:bg-orange-50/40"
          >
            <td className={cell}>
              <div className="min-w-64">
                <Link
                  href={productsHref({ ...NO_PRODUCT_FILTERS, typeCode: t.code })}
                  prefetch={false}
                  title="ดูสินค้าในกลุ่มนี้"
                  className={`mb-1 inline-block font-[family-name:var(--font-jetbrains),monospace] ${codeChip}`}
                >
                  {t.code}
                </Link>
                <p className="line-clamp-2 text-sm font-medium leading-snug" title={t.name}>
                  {t.name}
                </p>
              </div>
            </td>
            <td className={cell}>
              <span className={`${pill} ${TONE[KIND_TONE[t.kind]]}`}>{TYPE_KIND_LABEL[t.kind]}</span>
            </td>
            <Count value={t.activeCount} />
            <Count value={t.visibleCount} />
            <td className={cell}>
              <div className="flex flex-col items-start gap-1">
                <span className={`${pill} ${TONE[TYPE_STATUS_LOOK[t.status].tone]}`}>{TYPE_STATUS_LABEL[t.status]}</span>
                {t.mergedIntoCode ? <span className={`whitespace-nowrap text-[11px] ${mutedText}`}>รวมเข้า {t.mergedIntoCode}</span> : null}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}
