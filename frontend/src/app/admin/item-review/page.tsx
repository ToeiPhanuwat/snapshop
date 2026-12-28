import { ChevronRight } from "lucide-react";
import { EmptyList } from "@/components/admin/AdminTable";
import { ItemReviewCard } from "@/components/admin/ItemReviewCard";
import { PagePart } from "@/components/admin/PagePart";
import { mutedText, smallLink } from "@/components/admin/productLook";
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
          <WhyReview />
        </div>
        <RefreshButton />
      </div>
      <PagePart title="สินค้าที่รอตรวจ">{() => reviews(searchParams)}</PagePart>
    </>
  );
}

function WhyReview() {
  return (
    <div className={`mt-1 max-w-3xl space-y-1 text-sm ${mutedText}`}>
      <p>
        ไฟล์นำเข้าจัดสินค้าใหม่เหล่านี้รวมกับสินค้าเดิมที่อยู่คนละกลุ่ม ระบบจึงไม่แน่ใจว่าควรอยู่กลุ่มไหน ถ้าผิดกลุ่ม ลูกค้าจะเทียบราคาผิดสินค้า
      </p>
      <p>ถ้ากลุ่มที่ระบบเลือกถูก ให้กดยืนยัน ถ้าไม่ถูก ให้เลือกกลุ่มอื่น สินค้าจะขึ้นเว็บหลังยืนยัน</p>
      <details className="group">
        <summary className={`cursor-pointer list-none ${smallLink}`}>
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
          ดูตัวอย่าง
        </summary>
        <p className="mt-1 border-l-2 border-slate-700 pl-3 light:border-slate-300">
          ในระบบ คุชชั่น NO.01 กับ NO.02 อยู่คนละกลุ่ม แต่ไฟล์รอบนี้จัดทั้งสองเบอร์กับสินค้าใหม่ 1 รายการไว้กลุ่มเดียวกัน ระบบจึงไม่รู้ว่าสินค้าใหม่เป็น NO.01 หรือ NO.02
        </p>
      </details>
    </div>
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
