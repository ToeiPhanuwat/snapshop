import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminTypeTable } from "@/components/admin/AdminTypeTable";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { PageSizeLinks, TablePagination } from "@/components/admin/TablePagination";
import { TypeFilterBar } from "@/components/admin/TypeFilterBar";
import { TypeStatusCards } from "@/components/admin/TypeStatusCards";
import { getAdminTypes, getTypeStatusCounts } from "@/lib/api/admin";
import { parseTypeFilters, typesHref } from "@/lib/typeFilters";

export default function AdminTypesPage({ searchParams }: PageProps<"/admin/types">) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">กลุ่มสินค้าทั้งหมด</h1>
          <p className="mt-1 text-sm text-slate-400 light:text-slate-500">
            กลุ่มที่ไม่มีรายการแสดงได้ และกลุ่มตามกฎที่ยังไม่ยุบรวม จะไม่แสดงฝั่ง user ย้ายรายการเข้ากลุ่มด้วยรหัสกลุ่มในหน้าสินค้า
          </p>
        </div>
        <RefreshButton />
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400 light:text-slate-500">กำลังโหลด…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/admin/types">, "searchParams">) {
  const filters = parseTypeFilters(await searchParams);
  const { status, sort, page, size, ...search } = filters;
  const [types, counts] = await Promise.all([
    getAdminTypes({ ...search, status, sort, page, size }),
    getTypeStatusCounts(search),
  ]);
  if (types.items.length === 0 && types.total > 0) {
    // The address is of a page the list no longer has
    redirect(typesHref({ ...filters, page: Math.ceil(types.total / size) - 1 }));
  }
  return (
    <>
      <TypeStatusCards counts={counts} filters={filters} />
      <TypeFilterBar filters={filters} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400 light:text-slate-500">พบ {types.total.toLocaleString("th-TH")} กลุ่ม</p>
        <PageSizeLinks filters={filters} href={typesHref} />
      </div>
      <AdminTypeTable types={types.items} filters={filters} />
      <TablePagination filters={filters} href={typesHref} total={types.total} unit="กลุ่ม" />
    </>
  );
}
