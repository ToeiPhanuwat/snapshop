"use client";

import { ChevronRight, CircleCheck, Download, LoaderCircle, RotateCw, ScanSearch, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, type ReactNode } from "react";
import { checkFeedAction, deleteFeedAction, loadFeedAction, type ActionState } from "@/app/admin/actions";
import { formatClock, formatDuration, minutesBetween } from "@/lib/duration";
import { formatBytes } from "@/lib/imageFile";
import { NO_PRODUCT_FILTERS, productsHref } from "@/lib/productFilters";
import type { FeedState } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { AutoRefresh } from "./AutoRefresh";
import { DeleteFeedFile } from "./DeleteFeedFile";
import { mutedText, outlineButton, panel, pill, primaryButton, TONE } from "./productLook";

const count = (n: number) => n.toLocaleString("th-TH");

/**
 * Load the feed file, look the waiting items up in it, delete it. The backend says which of the three is possible
 * now, so a job started on one page shows as running on every other. The page reloads its data while that can change
 * by itself.
 *
 * @param now when the page was made; the browser's own clock would give other minutes than the server's
 */
export function FeedPanel({ title, state, now, children }: { title: string; state: FeedState; now: string; children?: ReactNode }) {
  const [loaded, load, loading] = useActionState(loadFeedAction, null);
  const [checked, check, checking] = useActionState(checkFeedAction, null);
  const [deleted, remove, deleting] = useActionState(deleteFeedAction, null);
  const headingId = useId();
  /** One of the three requests is on its way. */
  const asking = loading || checking || deleting;
  return (
    <section aria-labelledby={headingId} className={`overflow-hidden ${panel}`}>
      <AutoRefresh active={state.running !== null || state.file !== null || state.retryAt !== null} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 light:border-slate-100">
        <h2 id={headingId} className="text-sm font-semibold">
          {title}
        </h2>
        <FilePill state={state} now={now} />
      </div>
      <ol className="grid divide-y divide-slate-800 sm:grid-cols-2 sm:divide-x sm:divide-y-0 light:divide-slate-100">
        <Step number={1} title="โหลดไฟล์จาก Shopee" done={state.file !== null}>
          {state.file ? (
            <>
              <p className={note}>
                {formatBytes(state.file.sizeBytes)} โหลดเมื่อ {formatClock(state.file.loadedAt)} ใช้ได้ถึง {formatClock(state.file.expiresAt)}
              </p>
              <DeleteFeedFile action={remove} disabled={asking || state.deleteRefusal !== null} />
            </>
          ) : (
            <Load state={state} now={now} asking={asking} action={load} />
          )}
          <Refused answer={loaded} />
          <Refused answer={deleted} />
        </Step>
        <Step number={2} title="เช็คข้อมูลให้รายการที่รอ" done={nothingToCheck(state)}>
          <Check state={state} asking={asking} action={check} />
          <Refused answer={checked} />
        </Step>
      </ol>
      {children}
    </section>
  );
}

const note = `-mt-2 text-xs leading-relaxed ${mutedText}`;

function FilePill({ state: { file, retryAt, running }, now }: { state: FeedState; now: string }) {
  const [tone, text] =
    running === "LOAD" ? (["sky", "กำลังโหลดไฟล์"] as const)
    : running === "CHECK" ? (["sky", "กำลังเช็ค"] as const)
    : file ? (["emerald", `ไฟล์ใช้ได้อีก ${formatDuration(minutesBetween(now, file.expiresAt))}`] as const)
    : retryAt ? (["rose", "Shopee จำกัดการโหลด"] as const)
    : (["slate", "ไม่มีไฟล์"] as const);
  return <span className={`${pill} ${TONE[tone]}`}>{text}</span>;
}

function Step({ number, title, done, children }: { number: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3 p-4">
      {done ? (
        <CircleCheck className="size-6 shrink-0 text-emerald-400 light:text-emerald-600" aria-label="เสร็จแล้ว" />
      ) : (
        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border border-slate-600 text-xs font-semibold light:border-slate-300 ${mutedText}`}>
          {number}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
        <h3 className="text-sm font-medium leading-6">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function Load({ state, now, asking, action }: { state: FeedState; now: string; asking: boolean; action: () => void }) {
  const { running, lastLoad, loadRefusal, waitingCount } = state;
  const busy = running === "LOAD";
  const failed = !busy && lastLoad?.outcome === "FAILED";
  const reasonId = useId();
  return (
    <>
      {busy ? null : <LoadNote id={reasonId} state={state} now={now} />}
      <Act action={action} disabled={asking || loadRefusal !== null} primary={waitingCount > 0} icon={failed ? RotateCw : Download} busy={busy} describedBy={reasonId}>
        {busy ? "กำลังโหลด…" : failed ? "ลองโหลดใหม่" : "โหลดไฟล์ feed"}
      </Act>
    </>
  );
}

function LoadNote({ id, state: { retryAt, loadRefusal, lastLoad, waitingCount }, now }: { id: string; state: FeedState; now: string }) {
  if (!retryAt && !loadRefusal && lastLoad?.outcome === "FAILED") {
    return (
      <p id={id} className="-mt-2 text-xs leading-relaxed text-rose-400 light:text-rose-700">
        ครั้งล่าสุด {formatClock(lastLoad.startedAt)} ไม่สำเร็จ: {lastLoad.message}
      </p>
    );
  }
  const text = retryAt
    ? `Shopee ให้รอ โหลดใหม่ได้หลัง ${formatClock(retryAt)} (อีก ${formatDuration(minutesBetween(now, retryAt))})`
    : (loadRefusal ?? (waitingCount > 0 ? "ยังไม่มีไฟล์ในเครื่อง ไฟล์ใหญ่ราว 4 GB" : "ยังไม่ต้องโหลด เพราะไม่มีรายการรอ"));
  return (
    <p id={id} className={note}>
      {text}
    </p>
  );
}

/** Nothing waits, or everything that waits was already looked up in this file. */
function nothingToCheck({ file, running, waitingCount, checkableCount }: FeedState): boolean {
  return waitingCount === 0 || (file !== null && running !== "CHECK" && checkableCount === 0);
}

function Check({ state, asking, action }: { state: FeedState; asking: boolean; action: () => void }) {
  const { file, running, waitingCount, checkableCount, checkRefusal } = state;
  const reasonId = useId();
  if (waitingCount === 0) {
    return <p className={note}>ไม่มีรายการรอข้อมูล</p>;
  }
  if (nothingToCheck(state)) {
    return (
      <>
        <p className={note}>เช็คกับไฟล์นี้ครบแล้ว ไม่พบ {count(waitingCount)} รายการ เช็คใหม่ได้เมื่อมีไฟล์ใหม่</p>
        <Link
          href={productsHref({ ...NO_PRODUCT_FILTERS, status: "PRICE_PENDING" })}
          className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:underline light:text-orange-700"
        >
          ดูรายการที่ยังรอราคา <ChevronRight className="size-3.5" aria-hidden="true" />
        </Link>
      </>
    );
  }
  const busy = running === "CHECK";
  return (
    <>
      {busy ? null : (
        <p id={reasonId} className={note}>
          {file ? `${count(checkableCount)} รายการยังไม่ได้เช็คกับไฟล์นี้` : `รอ ${count(waitingCount)} รายการ โหลดไฟล์ก่อนจึงเช็คได้`}
        </p>
      )}
      <Act action={action} disabled={asking || checkRefusal !== null} primary={file !== null} icon={ScanSearch} busy={busy} describedBy={reasonId}>
        {busy ? "กำลังเช็ค…" : "เช็คข้อมูล"}
      </Act>
    </>
  );
}

function Act({
  action,
  disabled,
  primary,
  icon: Icon,
  busy,
  describedBy,
  children,
}: {
  action: () => void;
  disabled: boolean;
  primary: boolean;
  icon: LucideIcon;
  /** The job itself runs, perhaps started elsewhere. */
  busy: boolean;
  describedBy: string;
  children: ReactNode;
}) {
  return (
    <form action={action}>
      <button
        disabled={disabled || busy}
        aria-describedby={busy ? undefined : describedBy}
        className={`inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm ${primary ? primaryButton : outlineButton}`}
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Icon className="size-4" aria-hidden="true" />}
        {children}
      </button>
    </form>
  );
}

/** Why a request was refused. That one was accepted shows on its button. */
function Refused({ answer }: { answer: ActionState }) {
  return answer && !answer.ok ? <ActionMessage state={answer} themed /> : null;
}
