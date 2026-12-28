import Link from "next/link";
import { Suspense } from "react";
import { AdminProductTable } from "@/components/admin/AdminProductTable";
import { FeedPanel } from "@/components/admin/FeedPanel";
import { ImportHistory } from "@/components/admin/ImportHistory";
import { getAdminProducts, getFeedState, getKeywords, getRecentImports } from "@/lib/api/admin";

const loading = <p className="text-sm text-zinc-500">กำลังโหลด…</p>;

export default function AdminHome() {
  return (
    <>
      <section className="space-y-3">
        <h1 className="text-lg font-semibold">รอตรวจ (REVIEW)</h1>
        <p className="text-sm text-zinc-500">
          รายการใหม่ที่ไฟล์จัดไว้กับสมาชิกจากหลายกลุ่ม — ตรวจแล้วกดปิดได้เมื่อมีราคา
        </p>
        <Suspense fallback={loading}>
          <Products status="REVIEW" />
        </Suspense>
      </section>
      <section id="feed" className="space-y-3">
        <h2 className="text-lg font-semibold">ข้อมูลจาก feed</h2>
        <p className="text-sm text-zinc-500">
          โหลดไฟล์ feed จาก Shopee มาเก็บไว้ก่อน แล้วเช็คข้อมูล (ราคาที่ขาด รูป ประเภทร้าน stock คะแนน) ให้รายการที่รอ
        </p>
        <Suspense fallback={loading}>
          <Feed />
        </Suspense>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">รอราคาจากฟีด</h2>
        <p className="text-sm text-zinc-500">
          ราคาในไฟล์เป็นตัวย่อ (เช่น &quot;1.0พัน&quot;) ซ่อนจากเว็บ user จนกว่าจะเช็คข้อมูลจาก feed แล้วได้ราคา
        </p>
        <Suspense fallback={loading}>
          <Products status="PRICE_PENDING" />
        </Suspense>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">ไม่อยู่ในรอบนำเข้าล่าสุด</h2>
        <p className="text-sm text-zinc-500">
          ซ่อนจากเว็บ user แล้ว แต่ยังเป็นแถวปัจจุบัน เปิดหน้าสินค้าเพื่อตรวจว่าเลิกขายจริงหรือไม่ ถ้าเลิกขายให้ปิดสวิตช์ &quot;เปิดขาย&quot;
        </p>
        <Suspense fallback={loading}>
          <Products status="NOT_IN_LATEST" />
        </Suspense>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          นำเข้าล่าสุด <Link href="/admin/import" className="text-sm font-normal text-orange-700 hover:underline">นำเข้าไฟล์ใหม่</Link>
        </h2>
        <Suspense fallback={loading}>
          <RecentImports />
        </Suspense>
      </section>
    </>
  );
}

async function Products({ status }: { status: "REVIEW" | "NOT_IN_LATEST" | "PRICE_PENDING" }) {
  const page = await getAdminProducts({ status, size: 100 });
  return <AdminProductTable products={page.items} />;
}

async function Feed() {
  const state = await getFeedState();
  return <FeedPanel title="ไฟล์ feed ในเครื่อง" state={state} now={new Date().toISOString()} />;
}

async function RecentImports() {
  const [imports, categories] = await Promise.all([getRecentImports(), getKeywords()]);
  return <ImportHistory imports={imports.slice(0, 5)} categories={categories} />;
}
