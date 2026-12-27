"use client";

import { useState } from "react";
import { addKeywordAction, type ActionState } from "@/app/admin/actions";
import type { Category } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { inputBox, mutedText, outlineButton } from "./productLook";

const field = `mt-1 block h-10 w-full disabled:opacity-50 ${inputBox}`;

/**
 * Adds a search keyword under a shop category. The code cannot be changed later, so it is kept to valid letters.
 *
 * @param onAdded gets the new code and what to tell the admin; the page closes the form then
 */
export function KeywordForm({
  categories,
  disabled,
  onAdded,
}: {
  categories: Category[];
  disabled: boolean;
  onAdded: (code: string, message: string) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [categoryCode, setCategoryCode] = useState(categories[0]?.code ?? "");
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<ActionState>(null);
  const locked = busy || disabled;

  async function add() {
    const body = new FormData();
    body.set("code", code);
    body.set("name", name);
    body.set("categoryCode", categoryCode);
    setBusy(true);
    setRefused(null);
    let answer: ActionState;
    try {
      answer = await addKeywordAction(null, body);
    } catch {
      answer = { ok: false, message: "เพิ่มไม่ได้ ลองใหม่อีกครั้ง" };
    }
    setBusy(false);
    if (answer?.ok) {
      onAdded(code, answer.message);
    } else {
      setRefused(answer);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 p-4 light:border-slate-200">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={`text-xs ${mutedText}`}>
          รหัส (A-Z, 0-9, _) แก้ทีหลังไม่ได้
          <input
            value={code}
            maxLength={32}
            placeholder="EUCERIN"
            disabled={locked}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
            className={field}
          />
        </label>
        <label className={`text-xs ${mutedText}`}>
          ชื่อที่แสดงบนเว็บ
          <input
            value={name}
            maxLength={60}
            placeholder="Eucerin"
            disabled={locked}
            onChange={(event) => setName(event.target.value)}
            className={field}
          />
        </label>
        <label className={`text-xs ${mutedText}`}>
          หมวดใหญ่
          <select
            value={categoryCode}
            disabled={locked}
            onChange={(event) => setCategoryCode(event.target.value)}
            className={field}
          >
            {categories.map((category) => (
              <option key={category.code} value={category.code}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="button"
        disabled={locked || !code || !name.trim()}
        onClick={add}
        className={`h-9 px-4 text-sm ${outlineButton}`}
      >
        {busy ? "กำลังเพิ่ม…" : "เพิ่มคำค้น"}
      </button>
      <ActionMessage state={refused} themed />
    </div>
  );
}
