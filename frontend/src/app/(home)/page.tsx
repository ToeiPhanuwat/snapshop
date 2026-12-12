import { Suspense } from "react";
import { ProductTypeCard } from "@/components/product/ProductTypeCard";
import { SearchForm } from "@/components/product/SearchForm";
import { Brand } from "@/components/ui/Brand";
import { Pagination } from "@/components/ui/Pagination";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getProductTypes } from "@/lib/api/public";
import { PRODUCT_CATEGORY } from "@/lib/mockCategories";
import { pageIndex } from "@/lib/paging";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md light:border-slate-200 light:bg-white/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Brand />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">สินค้าที่มีหลายร้านขาย</h1>
        <Suspense fallback={<SearchForm action="/" placeholder="ค้นหาชื่อสินค้า" />}>
          {searchParams.then(({ q }) => (
            <SearchForm action="/" defaultValue={typeof q === "string" ? q : undefined} placeholder="ค้นหาชื่อสินค้า" />
          ))}
        </Suspense>
      </div>
      <Suspense fallback={<p className="text-sm text-zinc-500">กำลังโหลด…</p>}>
        <TypeGrid searchParams={searchParams} />
      </Suspense>
      </main>
    </>
  );
}

async function TypeGrid({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { q, page } = await searchParams;
  const text = typeof q === "string" ? q : undefined;
  const types = await getProductTypes({ q: text, page: pageIndex(page) });

  if (types.items.length === 0) {
    return <p className="text-sm text-zinc-500">{text ? `ไม่พบสินค้าที่ตรงกับ “${text}”` : "ยังไม่มีสินค้า"}</p>;
  }
  return (
    <>
      <p className="text-sm text-zinc-500">{types.total} ชนิดสินค้า</p>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {types.items.map((type) => (
          <li key={type.code}>
            <ProductTypeCard type={type} category={PRODUCT_CATEGORY} />
          </li>
        ))}
      </ul>
      <Pagination path="/" params={{ q: text }} page={types.page} size={types.size} total={types.total} />
    </>
  );
}
