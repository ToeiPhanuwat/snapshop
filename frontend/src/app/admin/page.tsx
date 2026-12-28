import { FileUp } from "lucide-react";
import { cache, Suspense } from "react";
import { FeedPanel } from "@/components/admin/FeedPanel";
import { IconTile } from "@/components/admin/IconTile";
import { ImportLink } from "@/components/admin/ImportLink";
import { LastChecks } from "@/components/admin/LastChecks";
import { LatestImportsCard } from "@/components/admin/LatestImportsCard";
import { OnSiteCard } from "@/components/admin/OnSiteCard";
import { OverviewTasks } from "@/components/admin/OverviewTasks";
import { PartFailed } from "@/components/admin/PartFailed";
import { mutedText, panel, partHeading } from "@/components/admin/productLook";
import { RefreshButton } from "@/components/admin/RefreshButton";
import {
  getFeedState,
  getKeywords,
  getLatestImports,
  getMissingImages,
  getProductStatusCounts,
  getReviewCounts,
  getTypeStatusCounts,
} from "@/lib/api/admin";
import { orNull } from "@/lib/orNull";
import { latestImports, overviewSummary, tasksOf } from "@/lib/overview";

/** Read once for the whole page, so its parts agree. What cannot be read is null, and only its part says so. */
const readOverview = cache(async () => {
  const [feed, review, products, types, missingImages, imports, categories] = await Promise.all([
    orNull(getFeedState()),
    orNull(getReviewCounts()),
    orNull(getProductStatusCounts({})),
    orNull(getTypeStatusCounts({})),
    orNull(getMissingImages()),
    orNull(getLatestImports()),
    orNull(getKeywords()),
  ]);
  return {
    feed,
    products,
    types,
    neverImported: imports?.length === 0,
    imports: imports && categories && latestImports(categories, imports),
    tasks: tasksOf({ feed, review, products, missingImages }),
    now: new Date().toISOString(),
  };
});

export default function AdminOverviewPage() {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">ภาพรวม</h1>
          <p className={`mt-1 text-sm ${mutedText}`}>
            <Suspense fallback="กำลังโหลด…">
              <Summary />
            </Suspense>
          </p>
        </div>
        <RefreshButton />
      </div>
      <Suspense>
        <Overview />
      </Suspense>
    </>
  );
}

async function Summary() {
  const { neverImported, tasks } = await readOverview();
  return neverImported ? "ยังไม่มีสินค้าในระบบ" : overviewSummary(tasks);
}

async function Overview() {
  const { feed, products, types, neverImported, imports, tasks, now } = await readOverview();
  if (neverImported) {
    return <FirstImport />;
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="space-y-6">
        <OverviewTasks tasks={tasks} />
        {feed ? (
          <FeedPanel title="ข้อมูลจาก feed" state={feed} now={now}>
            <LastChecks checks={feed.checks} />
          </FeedPanel>
        ) : (
          <PartFailed title="ข้อมูลจาก feed" />
        )}
      </div>
      <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-1">
        {products && types ? <OnSiteCard products={products} groupsOnSite={types.ON_SITE} /> : <PartFailed title="บนเว็บตอนนี้" />}
        {imports ? <LatestImportsCard imports={imports} now={now} /> : <PartFailed title="นำเข้าล่าสุดของแต่ละคำค้น" />}
      </div>
    </div>
  );
}

function FirstImport() {
  return (
    <section className={`flex flex-col items-center gap-3 p-10 text-center ${panel}`}>
      <IconTile icon={FileUp} tone="orange" className="size-12" />
      <div>
        <h2 className={partHeading}>เริ่มจากนำเข้าไฟล์แรก</h2>
        <p className={`mt-1 text-sm ${mutedText}`}>นำเข้าแล้วหน้านี้จะบอกว่าต้องทำอะไรต่อ และมีอะไรขึ้นเว็บแล้ว</p>
      </div>
      <ImportLink />
    </section>
  );
}
