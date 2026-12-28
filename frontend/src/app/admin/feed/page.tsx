import { redirect } from "next/navigation";
import { FeedHistory } from "@/components/admin/FeedHistory";
import { FeedPanel } from "@/components/admin/FeedPanel";
import { PagePart } from "@/components/admin/PagePart";
import { mutedText } from "@/components/admin/productLook";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { getFeedChecks, getFeedLoads, getFeedState } from "@/lib/api/admin";
import { feedHistoryHref, parseFeedHistoryFilters } from "@/lib/feedHistory";

export default function AdminFeedPage({ searchParams }: PageProps<"/admin/feed">) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">ข้อมูลจาก feed</h1>
          <p className={`mt-1 text-sm ${mutedText}`}>
            โหลดไฟล์ feed จาก Shopee มาเก็บไว้ แล้วเช็คราคา รูป ประเภทร้าน stock และคะแนน ให้รายการที่รอ
          </p>
        </div>
        <RefreshButton />
      </div>
      <PagePart title="ไฟล์ feed ในเครื่อง">{panel}</PagePart>
      <PagePart title="ประวัติ">{() => history(searchParams)}</PagePart>
    </>
  );
}

async function panel() {
  const state = await getFeedState();
  return <FeedPanel title="ไฟล์ feed ในเครื่อง" state={state} now={new Date().toISOString()} />;
}

async function history(searchParams: PageProps<"/admin/feed">["searchParams"]) {
  const filters = parseFeedHistoryFilters(await searchParams, await getFeedState());
  const shown = { page: filters.page, size: filters.size };
  const onlyTheTotal = { page: 0, size: 1 };
  const [checks, loads] = await Promise.all([
    getFeedChecks(filters.kind === "checks" ? shown : onlyTheTotal),
    getFeedLoads(filters.kind === "loads" ? shown : onlyTheTotal),
  ]);
  const { items, total } = filters.kind === "checks" ? checks : loads;
  if (items.length === 0 && total > 0) {
    redirect(feedHistoryHref({ ...filters, page: Math.ceil(total / filters.size) - 1 }));
  }
  return (
    <FeedHistory
      filters={filters}
      totals={{ checks: checks.total, loads: loads.total }}
      checks={filters.kind === "checks" ? checks : undefined}
      loads={filters.kind === "loads" ? loads : undefined}
    />
  );
}
