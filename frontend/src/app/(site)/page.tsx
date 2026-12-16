import { SearchX } from "lucide-react";
import { Suspense } from "react";
import { HomeHeader } from "@/components/home/HomeHeader";
import { ResetFiltersButton } from "@/components/home/ResetFiltersButton";
import { ProductTypeCard } from "@/components/product/ProductTypeCard";
import { Pagination } from "@/components/ui/Pagination";
import { getProductTypes } from "@/lib/api/public";
import { backendSearch, filterParams, NO_FILTERS, parseFilters } from "@/lib/homeFilters";
import { PRODUCT_CATEGORY } from "@/lib/mockCategories";

const main = "mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8";
const pageLink =
  "rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 hover:bg-slate-800 light:border-slate-200 light:bg-white light:hover:bg-slate-100";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense
      fallback={
        <>
          <HomeHeader filters={NO_FILTERS} total={null} />
          <main className={main}>
            <p className="text-sm text-slate-400">กำลังโหลด…</p>
          </main>
        </>
      }
    >
      <Catalog searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalog({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const filters = parseFilters(await searchParams);
  const search = backendSearch(filters);
  const types = search ? await getProductTypes(search) : { items: [], page: 0, size: 24, total: 0 };
  const filtered = Object.values(filterParams(filters)).some(Boolean);

  return (
    <>
      <HomeHeader filters={filters} total={types.total} />
      <main className={main}>
        <div className="mb-4 flex items-center justify-between text-xs text-slate-400 sm:hidden light:text-slate-500">
          <span>
            แสดงผลลัพธ์ <strong className="font-bold text-amber-400 light:text-amber-600">{types.total}</strong> รายการ
          </span>
          {filtered ? (
            <ResetFiltersButton className="cursor-pointer text-amber-400 underline disabled:opacity-60 light:text-amber-600">
              ล้างตัวกรอง
            </ResetFiltersButton>
          ) : null}
        </div>
        {types.items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/50 px-4 py-16 text-center light:border-slate-300 light:bg-white">
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-slate-800 text-slate-400 light:bg-slate-100">
              <SearchX className="size-7" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold">{filtered ? "ไม่พบสินค้าที่ตรงกับเงื่อนไข" : "ยังไม่มีสินค้า"}</h2>
            {filtered ? (
              <>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm light:text-slate-500">
                  ลองปรับลดจำนวนข้อเสนอขั้นต่ำ หรือเปลี่ยนคำค้นหาหมวดหมู่
                </p>
                <ResetFiltersButton className="mt-4 cursor-pointer rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60 sm:text-sm">
                  รีเซ็ตตัวกรองทั้งหมด
                </ResetFiltersButton>
              </>
            ) : null}
          </div>
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {types.items.map((type) => (
                <li key={type.code}>
                  <ProductTypeCard type={type} category={PRODUCT_CATEGORY} />
                </li>
              ))}
            </ul>
            <Pagination
              path="/"
              params={filterParams(filters)}
              page={types.page}
              size={types.size}
              total={types.total}
              linkClassName={pageLink}
            />
          </>
        )}
      </main>
    </>
  );
}
