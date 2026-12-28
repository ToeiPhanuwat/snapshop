import { EmptyList } from "@/components/admin/AdminTable";
import { ItemReviewCard } from "@/components/admin/ItemReviewCard";
import { PagePart } from "@/components/admin/PagePart";
import { mutedText } from "@/components/admin/productLook";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { PageSizeLinks, TablePagination } from "@/components/admin/TablePagination";
import { getItemReviews } from "@/lib/api/admin";
import { listHref, pageParams } from "@/lib/listAddress";
import { pageOf } from "@/lib/paging";

const itemReviewsHref = (shown: { page: number; size: number }) => listHref("/admin/item-review", {}, shown);

export default function AdminItemReviewPage({ searchParams }: PageProps<"/admin/item-review">) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">REVIEW กลุ่มสินค้า</h1>
          <p className={`mt-1 text-sm ${mutedText}`}>
            ระบบเลือกกลุ่มให้สินค้าใหม่ไว้แล้ว แต่ยังไม่แน่ใจ ถ้าถูกให้กดยืนยัน ถ้าไม่ถูกให้เลือกกลุ่มอื่น สินค้าจะขึ้นเว็บหลังยืนยัน
          </p>
        </div>
        <RefreshButton />
      </div>
      <PagePart title="สินค้าที่รอตรวจ">{() => reviews(searchParams)}</PagePart>
    </>
  );
}

async function reviews(searchParams: PageProps<"/admin/item-review">["searchParams"]) {
  const wanted = pageParams(await searchParams);
  const all = await getItemReviews();
  if (all.length === 0) {
    return <EmptyList text="ไม่มีสินค้าที่รอตรวจกลุ่ม" />;
  }
  const { page, rows } = pageOf(all, wanted);
  const shown = { ...wanted, page };
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm ${mutedText}`}>รอตรวจ {all.length.toLocaleString("th-TH")} รายการ</p>
        <PageSizeLinks filters={shown} href={itemReviewsHref} />
      </div>
      {rows.map((review) => (
        <ItemReviewCard key={`${review.item.itemId} ${review.group.code}`} review={review} />
      ))}
      <TablePagination filters={shown} href={itemReviewsHref} total={all.length} unit="รายการ" />
    </>
  );
}
