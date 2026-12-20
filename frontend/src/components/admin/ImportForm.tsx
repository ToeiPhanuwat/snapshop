"use client";

import { useRef, useState } from "react";
import { importAction, previewImportAction, type ActionState } from "@/app/admin/actions";
import type { Category, ImportPreview, ImportResult } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { ImportPreviewView } from "./ImportPreviewView";
import { KeywordForm } from "./KeywordForm";

type Step = "preview" | "import";

/**
 * Upload in two steps: preview what the file would change, then import it. The browser keeps the file and sends it
 * again for the import, so nothing waits on the server in between. A file holds the items of one search keyword, and
 * no keyword is chosen beforehand: the wrong one would file the items under the wrong brand.
 */
export function ImportForm({ categories }: { categories: Category[] }) {
  const [keyword, setKeyword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<Step | null>(null);
  const [state, setState] = useState<ActionState>(null);
  // Kept apart from `state`: a refused import shows its reason and leaves the preview for another try.
  // It belongs to the keyword it was computed for and shows only while that one is chosen.
  const [computed, setComputed] = useState<{ keyword: string; preview: ImportPreview }>();
  const preview = computed?.keyword === keyword ? computed.preview : undefined;
  const input = useRef<HTMLInputElement>(null);

  function choose(next: File | null, answer: ActionState = null) {
    setFile(next);
    setComputed(undefined);
    setState(answer);
    if (!next && input.current) {
      input.current.value = "";
    }
  }

  function chooseKeyword(code: string) {
    setKeyword(code);
    setState(null);
  }

  async function send(step: Step, chosen: File) {
    const body = new FormData();
    body.set("file", chosen);
    body.set("category", keyword);
    setBusy(step);
    setState(null);
    let answer: ActionState;
    try {
      answer = await (step === "preview" ? previewImportAction : importAction)(null, body);
    } catch {
      answer = { ok: false, message: "ส่งไฟล์ไม่ได้ ลองใหม่อีกครั้ง ถ้าแก้ไฟล์หลังเลือกไว้ ให้เลือกไฟล์ใหม่" };
    }
    setBusy(null);
    if (step === "import" && answer?.ok) {
      choose(null, answer);
    } else {
      setState(answer);
      const next = answer?.preview;
      if (next) {
        setComputed({ keyword, preview: next });
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-zinc-200">
        <label className="block space-y-1 text-sm">
          <span className="block font-medium">คำค้นของไฟล์นี้</span>
          <select
            value={keyword}
            disabled={busy !== null}
            onChange={(event) => chooseKeyword(event.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-2 py-2 disabled:opacity-50"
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
        </label>
        <details className="text-sm">
          <summary className="cursor-pointer text-zinc-600">เพิ่มคำค้นใหม่</summary>
          <KeywordForm categories={categories} onAdded={chooseKeyword} />
        </details>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">ไฟล์ CSV ที่จัดกลุ่มแล้ว</span>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            disabled={busy !== null}
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
        </label>
        <p className="text-xs text-zinc-500">
          ต้องมีคอลัมน์ รหัสสินค้า, namePrefix, ชื่อสินค้า, ราคา, …, รหัสกลุ่ม, ชื่อกลุ่ม, รหัสกลุ่มตามกฎ, ชื่อกลุ่มตามกฎ —
          ทั้งไฟล์นำเข้าในครั้งเดียว ถ้ามีแถวผิดจะไม่บันทึกอะไรเลย
        </p>
        {preview ? null : (
          <button
            type="button"
            disabled={file === null || keyword === "" || busy !== null}
            onClick={() => file && send("preview", file)}
            className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {busy === "preview" ? "กำลังคำนวณพรีวิว…" : "ดูพรีวิว"}
          </button>
        )}
        {state?.message ? <ActionMessage state={state} /> : null}
        {state?.result ? <Counts result={state.result} /> : null}
      </div>
      {file && preview ? (
        <>
          <p className="text-sm text-zinc-500">พรีวิว: ยังไม่มีอะไรถูกบันทึก ตัวเลขคำนวณด้วยกฎเดียวกับการนำเข้าจริง</p>
          <ImportPreviewView preview={preview} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => send("import", file)}
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {busy === "import" ? "กำลังนำเข้า…" : "นำเข้าไฟล์นี้"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => choose(null)}
              className="rounded-lg px-4 py-2 text-sm ring-1 ring-inset ring-zinc-300 disabled:opacity-50"
            >
              ยกเลิก
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function Counts({ result }: { result: ImportResult }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
      <dt className="text-zinc-500">แถวในไฟล์</dt><dd>{result.rowCount}</dd>
      <dt className="text-zinc-500">รายการใหม่</dt><dd>{result.insertedCount}</dd>
      <dt className="text-zinc-500">ราคาเปลี่ยน</dt><dd>{result.priceChangedCount}</dd>
      <dt className="text-zinc-500">ราคาเท่าเดิม</dt><dd>{result.unchangedCount}</dd>
      <dt className="text-zinc-500">ไม่อยู่ในรอบนี้ (ซ่อน)</dt><dd>{result.notInLatestCount}</dd>
      <dt className="text-zinc-500">กลุ่มใหม่</dt><dd>{result.newTypeCount}</dd>
    </dl>
  );
}
