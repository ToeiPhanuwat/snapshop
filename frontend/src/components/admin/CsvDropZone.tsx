import { FileSpreadsheet, Upload, X } from "lucide-react";
import { useId } from "react";
import { CSV_LIMIT } from "@/lib/csvFile";
import { formatDateTime } from "@/lib/format";
import { formatBytes } from "@/lib/imageFile";
import { IconTile } from "./IconTile";
import { mutedText, outlineButton, rowIcon } from "./productLook";

/** Where the import file is chosen, and what is known about the chosen one. Drops are taken by the whole page. */
export function CsvDropZone({
  file,
  disabled,
  onFiles,
  onRemove,
}: {
  file: File | null;
  disabled: boolean;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
}) {
  const inputId = useId();
  return (
    <div
      className={`relative rounded-2xl border-2 border-dashed border-slate-700 transition-colors has-[:focus-visible]:border-orange-500 light:border-slate-300 light:has-[:focus-visible]:border-orange-500 ${
        disabled ? "opacity-60" : "hover:border-orange-500/60 light:hover:border-orange-500/60"
      }`}
    >
      <input
        id={inputId}
        type="file"
        accept=".csv,text/csv"
        disabled={disabled}
        aria-label="ไฟล์ CSV ที่จัดกลุ่มแล้ว"
        className="sr-only"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          // Without this the browser stays silent when the same file is chosen again after a correction
          event.target.value = "";
        }}
      />
      {file ? (
        <div className="flex min-h-24 flex-col justify-center gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <IconTile icon={FileSpreadsheet} tone="emerald" className="size-11" />
            <div className="min-w-0">
              <p className="break-all text-sm font-medium">{file.name}</p>
              <p className={`mt-0.5 text-xs ${mutedText}`}>
                {`${formatBytes(file.size)} · แก้ไขล่าสุด ${formatDateTime(new Date(file.lastModified).toISOString())}`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <label
              htmlFor={inputId}
              className={`flex h-9 items-center px-4 text-sm ${outlineButton} ${disabled ? "pointer-events-none" : ""}`}
            >
              เปลี่ยนไฟล์
            </label>
            <button type="button" disabled={disabled} onClick={onRemove} aria-label="เอาไฟล์ออก" title="เอาไฟล์ออก" className={rowIcon}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={`flex min-h-44 flex-col items-center justify-center gap-2 p-6 text-center ${disabled ? "" : "cursor-pointer"}`}
        >
          <IconTile icon={Upload} tone="orange" className="size-11" />
          <span className="mt-1 font-medium">ลากไฟล์ CSV มาวางตรงไหนก็ได้ในหน้านี้</span>
          <span className={`text-sm ${mutedText}`}>
            หรือ <span className="text-orange-400 underline underline-offset-2 light:text-orange-700">คลิกเพื่อเลือกไฟล์</span>
          </span>
          <span className={`text-xs ${mutedText}`}>.csv ครั้งละ 1 ไฟล์ ไม่เกิน {CSV_LIMIT}</span>
        </label>
      )}
    </div>
  );
}
