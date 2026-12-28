import { ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { feedHistoryHref } from "@/lib/feedHistory";
import { formatDateTime } from "@/lib/format";
import { PAGE_SIZES } from "@/lib/paging";
import type { FeedSyncRun } from "@/types/api";
import { OUTCOME, OutcomePill } from "./feedOutcome";
import { dividedRows, hoveredRow, mutedText, smallLink } from "./productLook";

const n = (value: number) => value.toLocaleString("th-TH");

/** The last check of the feed in one line, the last few when unfolded, and the way to all of them. */
export function LastChecks({ checks }: { checks: FeedSyncRun[] }) {
  const last = checks.find((run) => run.outcome !== "RUNNING");
  if (!last) {
    return null;
  }
  const result =
    last.outcome === "DONE"
      ? `เจอ ${n(last.foundCount)} จาก ${n(last.requestedCount)} รายการ`
      : [OUTCOME[last.outcome].label, last.message].filter(Boolean).join(" ");
  return (
    <details className="group border-t border-slate-800 text-xs light:border-slate-100">
      <summary className={`flex cursor-pointer list-none items-center gap-2 px-4 py-3 ${mutedText} ${hoveredRow}`}>
        <span className="min-w-0 flex-1">{`เช็คล่าสุด ${formatDateTime(last.startedAt)} ${result}`}</span>
        ประวัติ
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className={`border-t border-slate-800 light:border-slate-100 ${dividedRows}`}>
        {checks.map((run) => (
          <li key={run.runId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
            <span className="w-36">{formatDateTime(run.startedAt)}</span>
            <OutcomePill outcome={run.outcome} />
            <span className={mutedText}>
              {run.outcome === "RUNNING" ? `หา ${n(run.requestedCount)} รายการ` : `เจอ ${n(run.foundCount)} จาก ${n(run.requestedCount)}`}
            </span>
          </li>
        ))}
        <li className="px-4 py-2.5">
          <Link href={feedHistoryHref({ kind: "checks", page: 0, size: PAGE_SIZES[0] })} className={smallLink}>
            ดูประวัติทั้งหมด <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </li>
      </ul>
    </details>
  );
}
