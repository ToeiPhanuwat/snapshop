import Link from "next/link";
import type { ReactNode } from "react";
import { formatDuration, minutesBetween } from "@/lib/duration";
import { FEED_HISTORY_LABEL, feedHistoryHref, type FeedHistoryFilters, type FeedHistoryKind } from "@/lib/feedHistory";
import { formatDateTime } from "@/lib/format";
import { formatBytes } from "@/lib/imageFile";
import { PAGE_SIZES } from "@/lib/paging";
import type { FeedLoad, FeedSyncRun, Page } from "@/types/api";
import { AdminTable, EmptyList, headingCell } from "./AdminTable";
import { FoundOf, OutcomePill } from "./feedOutcome";
import { mutedText } from "./productLook";
import { PageSizeLinks, TablePagination } from "./TablePagination";

const cell = "px-3 py-3 text-sm sm:px-4";
/** Left out on a narrow screen. */
const wide = "hidden sm:table-cell";

const EMPTY: Record<FeedHistoryKind, string> = { checks: "ยังไม่เคยเช็คข้อมูลจาก feed", loads: "ยังไม่เคยโหลดไฟล์ feed" };

/** Every check and every load there was, one kind at a time. A running one is on top. */
export function FeedHistory({
  filters,
  totals,
  checks,
  loads,
}: {
  filters: FeedHistoryFilters;
  /** How many there are of each kind. */
  totals: Record<FeedHistoryKind, number>;
  /** The page shown, of the kind the filters ask for. */
  checks?: Page<FeedSyncRun>;
  loads?: Page<FeedLoad>;
}) {
  const total = totals[filters.kind];
  const paged = total > PAGE_SIZES[0];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">ประวัติ</h2>
          <KindLinks filters={filters} totals={totals} />
        </div>
        {paged ? <PageSizeLinks filters={filters} href={feedHistoryHref} /> : null}
      </div>
      {total === 0 ? <EmptyList text={EMPTY[filters.kind]} /> : null}
      {total > 0 && checks ? <CheckTable runs={checks.items} /> : null}
      {total > 0 && loads ? <LoadTable runs={loads.items} /> : null}
      {paged ? <TablePagination filters={filters} total={total} unit="ครั้ง" href={feedHistoryHref} /> : null}
    </section>
  );
}

function KindLinks({ filters, totals }: { filters: FeedHistoryFilters; totals: Record<FeedHistoryKind, number> }) {
  const kinds = Object.keys(FEED_HISTORY_LABEL) as FeedHistoryKind[];
  return (
    <nav aria-label="ประวัติที่แสดง" className="inline-flex rounded-xl border border-slate-700 bg-slate-800 p-1 light:border-slate-200 light:bg-slate-100">
      {kinds.map((kind) => (
        <Link
          key={kind}
          href={feedHistoryHref({ ...filters, kind, page: 0 })}
          scroll={false}
          prefetch={false}
          aria-current={kind === filters.kind ? "true" : undefined}
          className={`rounded-lg px-3 py-1 text-xs font-semibold ${kind === filters.kind ? "bg-orange-500 text-white" : mutedText}`}
        >
          {FEED_HISTORY_LABEL[kind]} {totals[kind].toLocaleString("th-TH")}
        </Link>
      ))}
    </nav>
  );
}

function CheckTable({ runs }: { runs: FeedSyncRun[] }) {
  return (
    <HistoryTable started="เริ่มเช็ค" result="เจอ / เช็ค">
      {runs.map((run) => (
        <Row key={run.runId} run={run} result={<FoundOf run={run} />} />
      ))}
    </HistoryTable>
  );
}

function LoadTable({ runs }: { runs: FeedLoad[] }) {
  return (
    <HistoryTable started="เริ่มโหลด" result="ขนาด">
      {runs.map((run) => (
        <Row key={run.fileId} run={run} result={run.sizeBytes === null ? "—" : formatBytes(run.sizeBytes)} />
      ))}
    </HistoryTable>
  );
}

function HistoryTable({ started, result, children }: { started: string; result: string; children: ReactNode }) {
  const heading = (text: string, look = "") => (
    <th key={text} className={`${headingCell} ${look}`}>
      {text}
    </th>
  );
  return (
    <AdminTable headings={[heading(started), heading("สถานะ"), heading(result), heading("ใช้เวลา", wide), heading("หมายเหตุ", wide)]}>
      <tbody>{children}</tbody>
    </AdminTable>
  );
}

function Row({ run, result }: { run: FeedSyncRun | FeedLoad; result: ReactNode }) {
  const { startedAt, finishedAt, outcome, message } = run;
  const why = outcome === "DONE" ? null : message;
  return (
    <tr className="border-b border-slate-800 last:border-0 hover:bg-slate-800/40 light:border-slate-100 light:hover:bg-orange-50/40">
      <td className={cell}>
        <span className="whitespace-nowrap">{formatDateTime(startedAt)}</span>
        {why ? <span className={`block text-xs sm:hidden ${mutedText}`}>{why}</span> : null}
      </td>
      <td className={cell}>
        <OutcomePill outcome={outcome} />
      </td>
      <td className={`${cell} whitespace-nowrap text-right`}>{result}</td>
      <td className={`${cell} ${wide} whitespace-nowrap text-right ${mutedText}`}>
        {finishedAt ? formatDuration(minutesBetween(startedAt, finishedAt)) : "—"}
      </td>
      <td className={`${cell} ${wide} ${mutedText}`}>{why}</td>
    </tr>
  );
}
