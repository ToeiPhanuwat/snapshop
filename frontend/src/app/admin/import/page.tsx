import Link from "next/link";
import { Suspense } from "react";
import { ImportForm } from "@/components/admin/ImportForm";
import { ImportHistory } from "@/components/admin/ImportHistory";
import { getFeedState, getKeywords, getRecentImports } from "@/lib/api/admin";

export default function ImportPage() {
  return (
    <>
      <h1 className="text-lg font-semibold">นำเข้าไฟล์</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">กำลังโหลด…</p>}>
        <Upload />
      </Suspense>
      <Suspense fallback={null}>
        <WaitingForFeed />
      </Suspense>
      <h2 className="text-base font-semibold">ประวัติการนำเข้า</h2>
      <Suspense fallback={<p className="text-sm text-zinc-500">กำลังโหลด…</p>}>
        <History />
      </Suspense>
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
    <Link href="/admin#feed" className="block rounded-xl bg-orange-50 p-4 text-sm text-orange-800 ring-1 ring-orange-200">
      มี {waitingCount} รายการรอข้อมูลจาก feed — ไปเช็คข้อมูล →
    </Link>
  );
}

async function History() {
  return <ImportHistory imports={await getRecentImports()} />;
}
