import { Ban, Files, Upload } from "lucide-react";
import { DropOverlay } from "./DropOverlay";

/** What the page can do with a file. */
export type ImportStep = "preview" | "import";

/** What the page is busy with, one thing at a time; it takes no file meanwhile. */
export type PageTask = ImportStep | "keyword";

const WAIT_FOR: Record<PageTask, string> = {
  preview: "รอให้คำนวณพรีวิวเสร็จก่อน",
  import: "รอให้นำเข้าเสร็จก่อน",
  keyword: "รอให้เพิ่มคำค้นเสร็จก่อน",
};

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
  return <DropOverlay {...outcomeOf(count, busy, keywordName)} />;
}
