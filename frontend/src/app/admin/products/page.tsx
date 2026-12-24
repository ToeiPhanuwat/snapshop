import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminProductTable } from "@/components/admin/AdminProductTable";
import { ProductFilterBar } from "@/components/admin/ProductFilterBar";
import { ProductStatusCards } from "@/components/admin/ProductStatusCards";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { PageSizeLinks, TablePagination } from "@/components/admin/TablePagination";
import { getAdminProducts, getProductStatusCounts } from "@/lib/api/admin";
import { parseProductFilters, productsHref } from "@/lib/productFilters";

export default function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">สินค้าปัจจุบันทั้งหมด</h1>
        <RefreshButton />
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400 light:text-slate-500">กำลังโหลด…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const filters = parseProductFilters(await searchParams);
  const { status, page, size, ...search } = filters;
  const [products, counts] = await Promise.all([
    getAdminProducts({ ...search, status, page, size }),
    getProductStatusCounts(search),
  ]);
  if (products.items.length === 0 && products.total > 0) {
    // The last page lost its last item (it was moved out of the filter), or the address is old
    redirect(productsHref({ ...filters, page: Math.ceil(products.total / size) - 1 }));
  }
  return (
    <>
      <ProductStatusCards counts={counts} filters={filters} />
      <ProductFilterBar filters={filters} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400 light:text-slate-500">พบ {products.total.toLocaleString("th-TH")} รายการ</p>
        <PageSizeLinks filters={filters} href={productsHref} />
      </div>
      <AdminProductTable products={products.items} empty="ไม่พบสินค้าที่ตรงกับเงื่อนไข" />
      <TablePagination filters={filters} href={productsHref} total={products.total} />
    </>
  );
}
