import { CircleAlert, CircleCheck } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";
import type { ImportResult } from "@/types/api";
import { TONE } from "./productLook";

/** Why a file was not taken, previewed or imported. */
export function ImportRefusal({ state }: { state: NonNullable<ActionState> }) {
  const errors = state.errors ?? [];
  return (
    <div role="status" className={`rounded-xl border p-3 text-sm ${TONE.rose}`}>
      <div className="flex items-start gap-2">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="min-w-0 break-words">
          {state.message}
          {errors.length > 0 ? ` — พบ ${errors.length} จุด แก้ในไฟล์ให้ครบ แล้ววางไฟล์ใหม่` : ""}
        </p>
      </div>
      {errors.length > 0 ? (
        <ul className="mt-2 max-h-56 list-disc space-y-1 overflow-y-auto break-words pb-1 pl-10 text-xs">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export type DoneImport = { fileName: string; keywordName: string; result: ImportResult };

/** What the last import changed. */
export function ImportDone({ fileName, keywordName, result }: DoneImport) {
  const counts = [
    ["แถวในไฟล์", result.rowCount],
    ["รายการใหม่", result.insertedCount],
    ["ราคาเปลี่ยน", result.priceChangedCount],
    ["ราคาเท่าเดิม", result.unchangedCount],
    ["ไม่อยู่ในรอบนี้ (ซ่อน)", result.notInLatestCount],
    ["กลุ่มใหม่", result.newTypeCount],
  ] as const;
  return (
    <div role="status" className={`rounded-xl border p-4 ${TONE.emerald}`}>
      <p className="flex items-center gap-2 text-sm font-medium">
        <CircleCheck className="size-4" aria-hidden="true" />
        นำเข้าสำเร็จ
      </p>
      <p className="mt-1 break-all pl-6 text-xs">{`${fileName} เข้าคำค้น ${keywordName}`}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 pl-6 sm:grid-cols-3 lg:grid-cols-6">
        {counts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px]">{label}</dt>
            <dd className="text-lg font-bold text-slate-100 light:text-slate-800">{value.toLocaleString("th-TH")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
