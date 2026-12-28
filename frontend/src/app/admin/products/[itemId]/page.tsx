import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackToProducts } from "@/components/admin/BackToProducts";
import { ProductDetail } from "@/components/admin/ProductDetail";
import { mutedText } from "@/components/admin/productLook";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { getAdminProduct } from "@/lib/api/admin";
import { isItemId } from "@/lib/productFilters";

export default function AdminProductDetailPage({ params }: PageProps<"/admin/products/[itemId]">) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <BackToProducts />
        <RefreshButton />
      </div>
      <Suspense fallback={<p className={`text-sm ${mutedText}`}>กำลังโหลด…</p>}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}

async function Detail({ params }: Pick<PageProps<"/admin/products/[itemId]">, "params">) {
  const { itemId } = await params;
  const detail = isItemId(itemId) ? await getAdminProduct(itemId) : null;
  if (!detail) {
    notFound();
  }
  return <ProductDetail detail={detail} />;
}
