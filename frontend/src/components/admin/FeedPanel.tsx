"use client";

import { useActionState, useId } from "react";
import { checkFeedAction, deleteFeedAction, loadFeedAction, type ActionState } from "@/app/admin/actions";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/format";
import { formatBytes } from "@/lib/imageFile";
import type { FeedState, FeedSyncOutcome, FeedSyncRun } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { AutoRefresh } from "./AutoRefresh";

const OUTCOME: Record<FeedSyncOutcome, { label: string; tone: BadgeTone }> = {
  RUNNING: { label: "กำลังทำ", tone: "info" },
  DONE: { label: "เสร็จ", tone: "ok" },
  INCOMPLETE: { label: "ไม่ครบ", tone: "warn" },
  RATE_LIMITED: { label: "ถูกจำกัด (429)", tone: "danger" },
  FAILED: { label: "ล้มเหลว", tone: "danger" },
};

const PRIMARY = "bg-orange-600 text-white hover:bg-orange-700";
const DANGER = "text-rose-700 ring-1 ring-inset ring-rose-300";

/**
 * Load the feed file, look the waiting items up in it, delete it. The backend says which of the three is possible
 * now; the page reloads its data while that answer can change by itself.
 */
export function FeedPanel({ state }: { state: FeedState }) {
  const [loaded, load, loading] = useActionState(loadFeedAction, null);
  const [checked, check, checking] = useActionState(checkFeedAction, null);
  const [deleted, remove, deleting] = useActionState(deleteFeedAction, null);
  const asking = loading || checking || deleting;
  return (
    <div className="space-y-3">
      <AutoRefresh active={state.running !== null || state.file !== null || state.retryAt !== null} />
      <Facts state={state} />
      <div className="flex flex-wrap gap-4">
        <Step
          label={state.running === "LOAD" ? "กำลังโหลดไฟล์ feed…" : "โหลดไฟล์ feed"}
          look={PRIMARY} action={load} asking={asking} refusal={state.loadRefusal} answer={loaded}
        />
        <Step
          label={state.running === "CHECK" ? "กำลังเช็คข้อมูลจาก feed…" : "เช็คข้อมูลจาก feed"}
          look={PRIMARY} action={check} asking={asking} refusal={state.checkRefusal} answer={checked}
        />
        <Step
          label="ลบไฟล์ feed" look={DANGER} action={remove} asking={asking} refusal={state.deleteRefusal} answer={deleted}
          question="ลบไฟล์ feed ในเครื่อง? ถ้าจะใช้อีกต้องโหลดใหม่จาก Shopee ซึ่งอาจถูกจำกัด (429)"
        />
      </div>
      <Checks runs={state.checks} />
    </div>
  );
}

interface StepProps {
  label: string;
  look: string;
  action: () => void;
  /** One of the three requests is on its way. */
  asking: boolean;
  refusal: string | null;
  answer: ActionState;
  /** Asked before the action runs. */
  question?: string;
}

function Step({ label, look, action, asking, refusal, answer, question }: StepProps) {
  const reason = useId();
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (question && !confirm(question)) {
          event.preventDefault();
        }
      }}
      className="max-w-64 space-y-1"
    >
      <button
        type="submit"
        disabled={asking || refusal !== null}
        aria-describedby={refusal ? reason : undefined}
        className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${look}`}
      >
        {label}
      </button>
      {refusal ? <p id={reason} className="text-xs text-zinc-500">{refusal}</p> : null}
      <ActionMessage state={answer} />
    </form>
  );
}

function Facts({ state: { file, retryAt, waitingCount, checkableCount, lastLoad } }: { state: FeedState }) {
  const facts: [string, string][] = [
    ["ไฟล์ในเครื่อง", file ? `โหลดเมื่อ ${formatDateTime(file.loadedAt)} (${formatBytes(file.sizeBytes)})` : "ไม่มี"],
  ];
  if (file) {
    facts.push(["หมดอายุ", formatDateTime(file.expiresAt)]);
  }
  if (retryAt) {
    facts.push(["โหลดใหม่ได้หลัง", formatDateTime(retryAt)]);
  }
  facts.push(["รายการที่รอ", file ? `${waitingCount} (ยังไม่เช็คกับไฟล์นี้ ${checkableCount})` : String(waitingCount)]);
  if (lastLoad && lastLoad.outcome !== "DONE") {
    facts.push(["โหลดครั้งล่าสุด", `${OUTCOME[lastLoad.outcome].label} ${lastLoad.message ?? ""}`]);
  }
  return (
    <dl className="grid gap-x-6 gap-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-zinc-200 sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-zinc-500">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Checks({ runs }: { runs: FeedSyncRun[] }) {
  if (runs.length === 0) {
    return <p className="text-sm text-zinc-500">ยังไม่เคยเช็คข้อมูลจาก feed</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-zinc-200">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-zinc-500">
          <tr>
            <th className="p-3">เริ่มเช็ค</th>
            <th className="p-3">สถานะ</th>
            <th className="p-3 text-right">เช็ค</th>
            <th className="p-3 text-right">เจอ</th>
            <th className="p-3">หมายเหตุ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {runs.slice(0, 5).map((run) => (
            <tr key={run.runId}>
              <td className="whitespace-nowrap p-3">{formatDateTime(run.startedAt)}</td>
              <td className="p-3">
                <Badge tone={OUTCOME[run.outcome].tone}>{OUTCOME[run.outcome].label}</Badge>
              </td>
              <td className="p-3 text-right">{run.requestedCount}</td>
              <td className="p-3 text-right">{run.foundCount}</td>
              <td className="p-3 text-zinc-600">{run.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
