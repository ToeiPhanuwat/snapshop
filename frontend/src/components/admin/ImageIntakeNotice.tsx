import { ChevronDown, CircleAlert, FolderOpen, FolderUp, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { MAX_PICTURES_AT_ONCE } from "@/lib/pictureFolder";
import { quoted } from "./ImageDropZone";
import { rowIcon, TONE } from "./productLook";

/** What came of the files last given to the page; `folders` names the folders among them. */
export type Intake =
  | { kind: "unreadable"; folders: string[] }
  | { kind: "tooMany"; folders: string[]; count: number }
  | { kind: "taken"; folders: string[]; added: number; refused: string[]; skipped: string[] };

export function ImageIntakeNotice({ intake, onClose }: { intake: Intake; onClose: () => void }) {
  if (intake.kind === "unreadable") {
    return (
      <Notice tone="rose" icon={CircleAlert} onClose={onClose}>
        {`อ่านโฟลเดอร์ ${quoted(intake.folders)} ไม่ได้ ยังไม่ได้เพิ่มรูปใดเข้ารายการ ลองวางใหม่ หรือกด “เลือกโฟลเดอร์” แทน`}
      </Notice>
    );
  }
  if (intake.kind === "tooMany") {
    const { folders, count } = intake;
    const [given, advice] = folders.length
      ? [`โฟลเดอร์ ${quoted(folders)} มี`, "แบ่งเป็นโฟลเดอร์ย่อย แล้ววางทีละโฟลเดอร์"]
      : ["เลือกมา", "เลือกใหม่ทีละชุด"];
    return (
      <Notice tone="rose" icon={CircleAlert} onClose={onClose}>
        {`${given} ${count.toLocaleString("th-TH")} รูป รับได้ครั้งละไม่เกิน ${MAX_PICTURES_AT_ONCE} รูป ยังไม่ได้เพิ่มรูปใดเข้ารายการ ${advice}`}
      </Notice>
    );
  }

  const { folders, added, refused, skipped } = intake;
  const skippedFiles = skipped.length ? (
    <details className="group mt-1 text-xs">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1">
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
        {`ข้ามไฟล์ที่ไม่ใช่ JPG, PNG, WEBP ${skipped.length} ไฟล์`}
      </summary>
      <Lines lines={skipped} />
    </details>
  ) : null;
  if (refused.length) {
    return (
      <Notice tone="rose" icon={CircleAlert} onClose={onClose} details={<><Lines lines={refused} />{skippedFiles}</>}>
        {`ใช้ไม่ได้ ${refused.length} ไฟล์${added ? ` อีก ${added} รูปเพิ่มเข้ารายการแล้ว` : ""}`}
      </Notice>
    );
  }
  if (folders.length === 0) {
    return null;
  }
  return added ? (
    <Notice tone="slate" icon={FolderUp} onClose={onClose} details={skippedFiles}>
      {`เพิ่ม ${added} รูปจากโฟลเดอร์ ${quoted(folders)} แล้ว`}
    </Notice>
  ) : (
    <Notice tone="amber" icon={FolderOpen} onClose={onClose} details={skippedFiles}>
      {`ไม่มีรูปในโฟลเดอร์ ${quoted(folders)}`}
    </Notice>
  );
}

function Notice({
  tone,
  icon: Icon,
  details,
  onClose,
  children,
}: {
  tone: keyof typeof TONE;
  icon: LucideIcon;
  details?: ReactNode;
  onClose: () => void;
  children: string;
}) {
  return (
    <div role="status" className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${TONE[tone]}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words">
        <p>{children}</p>
        {details}
      </div>
      <button type="button" onClick={onClose} aria-label="ปิดข้อความ" title="ปิดข้อความ" className={rowIcon}>
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <ul className="mt-1 max-h-40 list-disc space-y-1 overflow-y-auto pl-4 text-xs">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}
