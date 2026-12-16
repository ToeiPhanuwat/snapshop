import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { GroupSummary } from "@/components/product/GroupSummary";
import { OfferHeader } from "@/components/product/OfferHeader";
import { OfferList } from "@/components/product/OfferList";
import { getProductType } from "@/lib/api/public";

const main = "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8";

export default function ProductTypePage({ params }: PageProps<"/types/[code]">) {
  return (
    <Suspense
      fallback={
        <>
          <OfferHeader code="" comparable={false} />
          <main className={main}>
            <p className="text-sm text-slate-400">กำลังโหลด…</p>
          </main>
        </>
      }
    >
      <TypeOffers params={params} />
    </Suspense>
  );
}

async function TypeOffers({ params }: Pick<PageProps<"/types/[code]">, "params">) {
  const { code } = await params;
  const type = await getProductType(code);
  if (!type) {
    notFound();
  }
  if (type.code !== code) {
    // กลุ่ม E ที่ถูกรวมเข้ากลุ่ม R: ลิงก์เดิมพาไปหน้ากลุ่ม R (ชั่วคราว เผื่อยกเลิกการรวมในอนาคต)
    redirect(`/types/${type.code}`);
  }
  return (
    <>
      <OfferHeader code={type.code} comparable={type.offers.length > 1} />
      <main className={main}>
        <GroupSummary type={type} />
        <div className="mt-8">
          <OfferList offers={type.offers} />
        </div>
      </main>
    </>
  );
}
