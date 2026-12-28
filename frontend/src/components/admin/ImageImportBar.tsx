import { CircleCheck, CircleX, LoaderCircle, Square } from "lucide-react";
import type { PictureGroup, QueueRow } from "@/lib/imageQueue";
import { mutedText, outlineButton, primaryButton } from "./productLook";

export interface ImportProgress {
  done: number;
  total: number;
  stopping: boolean;
}

export interface ImportResult {
  imported: number;
  failed: number;
  /** Not tried, because the admin stopped before them. */
  left: number;
}

/** Imports the list and says how far it is. It stays in view under a long list. */
export function ImageImportBar({
  rows,
  severalPages,
  progress,
  result,
  disabled,
  onImport,
  onStop,
  onClearDone,
}: {
  rows: QueueRow[];
  /** The list does not fit on one page, so that some of what an import sends is out of sight. */
  severalPages: boolean;
  progress: ImportProgress | null;
  result: ImportResult | null;
  disabled: boolean;
  onImport: () => void;
  onStop: () => void;
  onClearDone: () => void;
}) {
  const count = (group: PictureGroup) => rows.filter((row) => row.group === group).length;
  const ready = count("ready");
  const failed = count("failed");
  const done = count("done");
  const checking = count("checking");
  const waiting = ready + failed;
  return (
    <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-xl sm:px-4 light:border-slate-300 light:bg-white">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div role="status" className="min-w-0 flex-1 text-sm">
          {progress ? (
            <Progress {...progress} />
          ) : (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {result ? <Result {...result} /> : <span>นำเข้าได้ <strong>{waiting}</strong>{` จาก ${rows.length} รูป`}</span>}
              <Unready checking={checking} fix={count("fix")} />
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {progress ? (
            <button
              type="button"
              disabled={progress.stopping}
              onClick={onStop}
              className={`flex h-10 flex-1 items-center justify-center gap-2 px-4 text-sm sm:flex-none ${outlineButton}`}
            >
              <Square className="size-3.5" aria-hidden="true" />
              หยุด
            </button>
          ) : null}
          {done && !progress ? (
            <button type="button" disabled={disabled} onClick={onClearDone} className={`h-10 flex-1 whitespace-nowrap px-4 text-sm sm:flex-none ${outlineButton}`}>
              {`ล้างที่สำเร็จ (${done})`}
            </button>
          ) : null}
          {progress || waiting || !done ? (
            <button
              type="button"
              // a picture still being checked may be for the same item as one that is ready
              disabled={disabled || waiting === 0 || checking > 0}
              onClick={onImport}
              className={`flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm sm:flex-none ${primaryButton}`}
            >
              {progress ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  กำลังนำเข้า…
                </>
              ) : (
                `${importLabel(ready, failed, result)}${waiting && severalPages ? " (ทุกหน้า)" : ""}`
              )}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function importLabel(ready: number, failed: number, result: ImportResult | null) {
  const waiting = ready + failed;
  if (waiting === 0) {
    return "นำเข้า";
  }
  if (ready === 0) {
    return `ลองใหม่ ${failed} รูป`;
  }
  return `${result?.left ? "นำเข้าต่อ" : "นำเข้า"} ${waiting} รูป`;
}

function Progress({ done, total, stopping }: ImportProgress) {
  const percent = `${Math.round((done / total) * 100)}%`;
  return (
    <>
      <p className="flex justify-between gap-3">
        {stopping ? (
          <span>กำลังหยุด รอรูปนี้เสร็จก่อน</span>
        ) : (
          <span>
            กำลังนำเข้ารูปที่ <strong>{done + 1}</strong>{` จาก ${total}`}
          </span>
        )}
        <span className={mutedText}>{percent}</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700 light:bg-slate-200">
        <div className="h-2 rounded-full bg-orange-500 transition-all" style={{ width: percent }} />
      </div>
    </>
  );
}

function Result({ imported, failed, left }: ImportResult) {
  return (
    <>
      {imported ? (
        <span className="inline-flex items-center gap-1.5 text-emerald-400 light:text-emerald-700">
          <CircleCheck className="size-4" aria-hidden="true" />
          {`นำเข้าสำเร็จ ${imported} รูป`}
        </span>
      ) : null}
      {failed ? (
        <span className="inline-flex items-center gap-1.5 text-rose-400 light:text-rose-700">
          <CircleX className="size-4" aria-hidden="true" />
          {`ไม่สำเร็จ ${failed} รูป`}
        </span>
      ) : null}
      {left ? <span className={mutedText}>{`หยุดไว้ เหลือ ${left} รูป`}</span> : null}
    </>
  );
}

/** Pictures an import would leave behind. */
function Unready({ checking, fix }: { checking: number; fix: number }) {
  const parts = [checking ? `กำลังตรวจรหัส ${checking} รูป` : "", fix ? `ต้องแก้ก่อน ${fix} รูป` : ""].filter(Boolean);
  return parts.length ? <span className={mutedText}>{parts.join(" · ")}</span> : null;
}
