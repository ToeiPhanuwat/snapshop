"use client";

import { ChevronDown, LoaderCircle, Plus, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { importAction, previewImportAction, type ActionState } from "@/app/admin/actions";
import { csvFileProblem } from "@/lib/csvFile";
import { keywordName } from "@/lib/keywords";
import { useFileDrop } from "@/lib/useFileDrop";
import type { Category, ImportPreview } from "@/types/api";
import { CsvDropZone } from "./CsvDropZone";
import { FileDropOverlay, type ImportStep, type PageTask } from "./FileDropOverlay";
import { ImportConfirm } from "./ImportConfirm";
import { ImportDone, ImportRefusal, type DoneImport } from "./ImportOutcome";
import { ImportPreviewView } from "./ImportPreviewView";
import { KeywordForm } from "./KeywordForm";
import { inputBox, mutedText, panel, pill, primaryButton, TONE } from "./productLook";

/**
 * Upload in two steps: preview what the file would change, then import it. The browser keeps the file and sends it
 * again for the import, so nothing waits on the server in between. A file holds the items of one search keyword, and
 * no keyword is chosen beforehand: the wrong one would file the items under the wrong brand.
 *
 * Only a new file starts its preview by itself. A keyword does not: the arrow keys change it at every press.
 */
export function ImportForm({ categories }: { categories: Category[] }) {
  const [keyword, setKeyword] = useState("");
  const [addingKeyword, setAddingKeyword] = useState(false);
  const [addedKeyword, setAddedKeyword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<PageTask | null>(null);
  // Shown where its step was started: a refused import leaves the preview for another try.
  const [refused, setRefused] = useState<{ step: ImportStep; state: NonNullable<ActionState> } | null>(null);
  // It belongs to the keyword it was computed for and shows only while that one is chosen.
  const [computed, setComputed] = useState<{ keyword: string; preview: ImportPreview } | null>(null);
  const [done, setDone] = useState<DoneImport | null>(null);
  const card = useRef<HTMLElement>(null);
  const dragged = useFileDrop({ busy: busy !== null, onDrop: (drag) => receive([...drag.files]) });

  const locked = busy !== null;
  const chosenName = keywordName(categories, keyword);
  const preview = computed?.keyword === keyword ? computed.preview : null;

  function chooseKeyword(code: string, added = "") {
    setKeyword(code);
    setAddedKeyword(added);
    setRefused(null);
  }

  function hold(next: File | null) {
    setFile(next);
    setComputed(null);
    setRefused(null);
    setDone(null);
  }

  /** A file may be dropped with the card scrolled away, and what comes of it shows there. */
  const showCard = () => card.current?.scrollIntoView({ block: "nearest" });

  function receive(files: File[]) {
    const [next] = files;
    if (!next) {
      return;
    }
    showCard();
    const problem = csvFileProblem(files);
    if (problem) {
      setRefused({ step: "preview", state: { ok: false, message: problem } });
      return;
    }
    hold(next);
    if (keyword) {
      void send("preview", next);
    }
  }

  async function send(step: ImportStep, chosen: File) {
    const body = new FormData();
    body.set("file", chosen);
    body.set("category", keyword);
    setBusy(step);
    setRefused(null);
    let answer: ActionState;
    try {
      answer = await (step === "preview" ? previewImportAction : importAction)(null, body);
    } catch {
      answer = { ok: false, message: "ส่งไฟล์ไม่ได้ ลองใหม่อีกครั้ง ถ้าแก้ไฟล์หลังเลือกไว้ ให้เลือกไฟล์ใหม่" };
    }
    setBusy(null);
    if (answer?.result) {
      hold(null);
      chooseKeyword("");
      setDone({ fileName: chosen.name, keywordName: chosenName, result: answer.result });
      showCard();
    } else if (answer?.preview) {
      setComputed({ keyword, preview: answer.preview });
    } else if (answer) {
      setRefused({ step, state: answer });
    }
  }

  return (
    <>
      <FileDropOverlay count={dragged} busy={busy} keywordName={chosenName} />
      <section ref={card} aria-label="เลือกคำค้นและไฟล์" className={`scroll-mt-4 space-y-4 p-4 sm:p-5 ${panel}`}>
        <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
          <div>
            <KeywordField
              categories={categories}
              value={keyword}
              disabled={locked}
              missing={file !== null && keyword === ""}
              onChoose={chooseKeyword}
            />
            <button
              type="button"
              disabled={locked}
              aria-expanded={addingKeyword}
              onClick={() => setAddingKeyword(!addingKeyword)}
              className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg py-1 text-xs text-orange-400 hover:underline disabled:cursor-default disabled:opacity-40 light:text-orange-700"
            >
              {addingKeyword ? <X className="size-3.5" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
              {addingKeyword ? "ปิดฟอร์มเพิ่มคำค้น" : "เพิ่มคำค้นใหม่"}
            </button>
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-sm font-medium">ไฟล์ CSV ที่จัดกลุ่มแล้ว</p>
            <CsvDropZone file={file} disabled={locked} onFiles={receive} onRemove={() => hold(null)} />
          </div>
        </div>
        {addingKeyword ? (
          <KeywordForm
            categories={categories}
            adding={busy === "keyword"}
            disabled={locked}
            onAdding={(adding) => setBusy(adding ? "keyword" : null)}
            onAdded={(code, message) => {
              chooseKeyword(code, message);
              setAddingKeyword(false);
            }}
          />
        ) : null}
        {addedKeyword ? (
          <p role="status" className="text-xs text-emerald-400 light:text-emerald-700">{`${addedKeyword} และเลือกให้ไฟล์นี้`}</p>
        ) : null}
        {refused?.step === "preview" ? <ImportRefusal state={refused.state} /> : null}
        {done ? <ImportDone {...done} /> : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <RequiredColumns />
          {preview ? null : (
            <button
              type="button"
              disabled={file === null || keyword === "" || locked}
              onClick={() => file && send("preview", file)}
              className={`flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm ${primaryButton}`}
            >
              {busy === "preview" ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  กำลังคำนวณพรีวิว…
                </>
              ) : (
                "ดูพรีวิว"
              )}
            </button>
          )}
        </div>
      </section>
      {file && preview ? (
        <section aria-label="พรีวิว" className="space-y-3">
          <ImportPreviewView preview={preview} keywordName={chosenName} />
          <ImportConfirm
            fileName={file.name}
            keywordName={chosenName}
            importing={busy === "import"}
            disabled={locked}
            refused={refused?.step === "import" ? refused.state : null}
            onCancel={() => hold(null)}
            onImport={() => send("import", file)}
          />
        </section>
      ) : null}
    </>
  );
}

function KeywordField({
  categories,
  value,
  disabled,
  missing,
  onChoose,
}: {
  categories: Category[];
  value: string;
  disabled: boolean;
  missing: boolean;
  onChoose: (code: string) => void;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <>
      <label htmlFor={id} className="block text-sm font-medium">
        คำค้นของไฟล์นี้
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-describedby={missing ? hintId : undefined}
        onChange={(event) => onChoose(event.target.value)}
        className={`mt-2 block h-10 w-full disabled:opacity-50 ${inputBox} ${missing ? "ring-1 ring-amber-500" : ""}`}
      >
        <option value="">— เลือกคำค้น —</option>
        {categories
          .filter((category) => category.keywords.length > 0)
          .map((category) => (
            <optgroup key={category.code} label={category.name}>
              {category.keywords.map((k) => (
                <option key={k.code} value={k.code}>
                  {k.name}
                </option>
              ))}
            </optgroup>
          ))}
      </select>
      {missing ? (
        <p id={hintId} className="mt-2 text-xs text-amber-400 light:text-amber-700">
          เลือกคำค้นก่อน จึงจะดูพรีวิวได้
        </p>
      ) : null}
    </>
  );
}

const COLUMNS = [
  "รหัสสินค้า",
  "namePrefix",
  "ชื่อสินค้า",
  "ราคา",
  "ขาย",
  "ชื่อร้านค้า",
  "อัตราค่าคอมมิชชัน",
  "คอมมิชชัน",
  "ลิงก์สินค้า",
  "ลิงก์ข้อเสนอ",
  "รหัสกลุ่ม",
  "ชื่อกลุ่ม",
  "รหัสกลุ่มตามกฎ",
  "ชื่อกลุ่มตามกฎ",
];

function RequiredColumns() {
  return (
    <details className={`group min-w-0 text-xs ${mutedText}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-2">
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
        {`คอลัมน์ที่ต้องมี ${COLUMNS.length} คอลัมน์`}
      </summary>
      <ul className="flex flex-wrap gap-1.5 py-1">
        {COLUMNS.map((column) => (
          <li key={column} className={`${pill} ${TONE.slate}`}>
            {column}
          </li>
        ))}
      </ul>
      <p className="mt-2">ทั้งไฟล์นำเข้าในครั้งเดียว ถ้ามีแถวผิดจะไม่บันทึกอะไรเลย</p>
    </details>
  );
}
