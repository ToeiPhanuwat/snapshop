import { CircleCheck, Eye } from "lucide-react";
import { EmptyList } from "@/components/admin/AdminTable";
import { FilterCard } from "@/components/admin/FilterCard";
import { ImageReviewCard } from "@/components/admin/ImageReviewCard";
import { PagePart } from "@/components/admin/PagePart";
import { mutedText } from "@/components/admin/productLook";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { PageSizeLinks, TablePagination } from "@/components/admin/TablePagination";
import { getImageReviews } from "@/lib/api/admin";
import {
  IMAGE_REVIEW_STATUS_LABEL,
  imageReviewsHref,
  listImageReviews,
  parseImageReviewFilters,
  type ImageReviewStatus,
} from "@/lib/imageReview";

export default function AdminImageReviewPage({ searchParams }: PageProps<"/admin/image-review">) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">REVIEW รูปสินค้า</h1>
          <p className={`mt-1 max-w-3xl text-sm ${mutedText}`}>
            อัปโหลดรูปให้รายการเดียวก็พอ แล้วเลือกที่นี่ว่ารายการไหนใช้รูปเดียวกัน รายการที่แสดงด้วยกันอยู่กลุ่มตามชื่อและกลุ่มตามกฎเดียวกัน รูปขึ้นเว็บหลังกดยืนยัน
          </p>
        </div>
        <RefreshButton />
      </div>
      <PagePart title="รูปที่รอ REVIEW">{() => reviews(searchParams)}</PagePart>
    </>
  );
}

async function reviews(searchParams: PageProps<"/admin/image-review">["searchParams"]) {
  const wanted = parseImageReviewFilters(await searchParams);
  const { groups, page, total, counts, missing } = listImageReviews(await getImageReviews(), wanted);
  const shown = { ...wanted, page };
  const waiting = shown.status === "WAITING";
  const card = (status: ImageReviewStatus) => ({
    href: imageReviewsHref({ ...shown, status, page: 0 }),
    chosen: shown.status === status,
    label: IMAGE_REVIEW_STATUS_LABEL[status],
    count: counts[status],
  });
  return (
    <>
      <nav aria-label="กรองตามสถานะ" className="grid grid-cols-2 gap-3 sm:max-w-md">
        <FilterCard {...card("WAITING")} tone="amber" icon={Eye} />
        <FilterCard {...card("COMPLETE")} tone="emerald" icon={CircleCheck} />
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm ${mutedText}`}>
          พบ {total.toLocaleString("th-TH")} กลุ่ม{" "}
          {waiting ? `ยังไม่มีรูป ${missing.toLocaleString("th-TH")} รายการ` : "เปลี่ยนรูปได้เมื่อกลุ่มนั้นมีมากกว่า 1 รูป"}
        </p>
        <PageSizeLinks filters={shown} href={imageReviewsHref} />
      </div>
      {groups.map((review) => (
        <ImageReviewCard key={`${review.typeCode} ${review.ruleTypeName}`} review={review} />
      ))}
      {total === 0 ? <EmptyList text={waiting ? "ไม่มีรูปที่รอ REVIEW" : "ยังไม่มีกลุ่มที่มีรูปครบ"} /> : null}
      <TablePagination filters={shown} href={imageReviewsHref} total={total} unit="กลุ่ม" />
    </>
  );
}
