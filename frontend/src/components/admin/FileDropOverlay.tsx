import { Ban, Files, Upload, type LucideIcon } from "lucide-react";
import { mutedText, TONE } from "./productLook";

/** What the page can do with a file. */
export type ImportStep = "preview" | "import";

/** What the page is busy with, one thing at a time; it takes no file meanwhile. */
export type PageTask = ImportStep | "keyword";

const WAIT_FOR: Record<PageTask, string> = {
  preview: "รอให้คำนวณพรีวิวเสร็จก่อน",
  import: "รอให้นำเข้าเสร็จก่อน",
  keyword: "รอให้เพิ่มคำค้นเสร็จก่อน",
};
const EDGE = { amber: "border-amber-500", rose: "border-rose-500", orange: "border-orange-500" };

function outcomeOf(count: number, busy: PageTask | null, keywordName: string) {
  if (busy) {
    return { tone: "amber", icon: Ban, title: "ตอนนี้วางไฟล์ไม่ได้", text: WAIT_FOR[busy] } as const;
  }
  if (count > 1) {
    return { tone: "rose", icon: Files, title: "วางได้ครั้งละ 1 ไฟล์", text: `กำลังลากอยู่ ${count} ไฟล์` } as const;
  }
  const next = keywordName ? `จะคำนวณพรีวิวของ ${keywordName} ให้ทันที` : "แล้วเลือกคำค้นเพื่อดูพรีวิว";
  return { tone: "orange", icon: Upload, title: "วางไฟล์ CSV ได้เลย", text: next } as const;
}

/**
 * Covers the page while files are dragged over it and says what dropping them would do.
 *
 * @param count how many files are being dragged
 * @param keywordName the chosen keyword, empty when none is
 */
export function FileDropOverlay({ count, busy, keywordName }: { count: number; busy: PageTask | null; keywordName: string }) {
  if (count === 0) {
    return null;
  }
  const { tone, icon, title, text } = outcomeOf(count, busy, keywordName);
  const Icon: LucideIcon = icon;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 m-0 bg-slate-950/80 p-4 light:bg-white/85">
      <div className={`flex h-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed text-center ${EDGE[tone]}`}>
        <span className={`flex size-16 items-center justify-center rounded-2xl border ${TONE[tone]}`}>
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <p className="text-xl font-semibold">{title}</p>
        <p className={`px-4 text-sm ${mutedText}`}>{text}</p>
      </div>
    </div>
  );
}
