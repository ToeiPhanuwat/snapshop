import { LoaderCircle } from "lucide-react";
import type { ActionState } from "@/app/admin/actions";
import { ImportRefusal } from "./ImportOutcome";
import { mutedText, outlineButton, primaryButton } from "./productLook";

/** Imports the previewed file or lets it go. It stays in view under the long preview, with the reason of a refusal. */
export function ImportConfirm({
  fileName,
  keywordName,
  importing,
  disabled,
  refused,
  onCancel,
  onImport,
}: {
  fileName: string;
  keywordName: string;
  importing: boolean;
  disabled: boolean;
  refused: ActionState;
  onCancel: () => void;
  onImport: () => void;
}) {
  return (
    <div className="sticky bottom-3 z-20 space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-xl sm:px-4 light:border-slate-300 light:bg-white">
      {refused ? <ImportRefusal state={refused} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm">
          <span className={`break-all ${mutedText}`}>{fileName}</span> เข้าคำค้น <strong>{keywordName}</strong>
        </p>
        <div className="flex shrink-0 gap-2">
          <button type="button" disabled={disabled} onClick={onCancel} className={`h-10 flex-1 px-4 text-sm sm:flex-none ${outlineButton}`}>
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onImport}
            className={`flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm sm:flex-none ${primaryButton}`}
          >
            {importing ? (
              <>
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                กำลังนำเข้า…
              </>
            ) : (
              "นำเข้าไฟล์นี้"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
