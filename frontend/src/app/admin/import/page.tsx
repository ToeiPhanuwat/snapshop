import { Rss } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ImportForm } from "@/components/admin/ImportForm";
import { ImportHistory } from "@/components/admin/ImportHistory";
import { mutedText, TONE } from "@/components/admin/productLook";
import { getFeedState, getKeywords, getRecentImports } from "@/lib/api/admin";

const loading = <p className={`text-sm ${mutedText}`}>กำลังโหลด…</p>;

export default function ImportPage() {
  return (
    <>
      <div>
        <h1 className="text-lg font-semibold">นำเข้าไฟล์</h1>
        <p className={`mt-1 text-sm ${mutedText}`}>ดูพรีวิวก่อนทุกครั้ง ระบบบันทึกเมื่อกดนำเข้าเท่านั้น</p>
      </div>
      <Suspense fallback={loading}>
        <Upload />
      </Suspense>
      <Suspense fallback={null}>
        <WaitingForFeed />
      </Suspense>
      <section className="space-y-3">
        <h2 className="text-base font-semibold">ประวัติการนำเข้า</h2>
        <Suspense fallback={loading}>
          <History />
        </Suspense>
      </section>
    </>
  );
}

async function Upload() {
  return <ImportForm categories={await getKeywords()} />;
}

/** An import never asks Shopee, so the admin has to know that a look-up is still to be done. */
async function WaitingForFeed() {
  const { waitingCount } = await getFeedState();
  return waitingCount === 0 ? null : (
    <Link href="/admin#feed" className={`flex items-center gap-3 rounded-2xl border p-4 text-sm ${TONE.orange}`}>
      <Rss className="size-4 shrink-0" aria-hidden="true" />
      <span>มี {waitingCount} รายการรอข้อมูลจาก feed — ไปเช็คข้อมูล →</span>
    </Link>
  );
}

async function History() {
  const [imports, categories] = await Promise.all([getRecentImports(), getKeywords()]);
  return <ImportHistory imports={imports} categories={categories} />;
}
