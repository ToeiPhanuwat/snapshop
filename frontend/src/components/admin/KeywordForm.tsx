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
 * @param adding whether the keyword is on its way; the page keeps this, as nothing else on it may start meanwhile
 * @param disabled locks the form, also for something else that the page is doing
 * @param onAdding told when the adding starts and ends
 * @param onAdded gets the new code and what to tell the admin; the page closes the form then
 */
export function KeywordForm({
  categories,
  adding,
  disabled,
  onAdding,
  onAdded,
}: {
  categories: Category[];
  adding: boolean;
  disabled: boolean;
  onAdding: (adding: boolean) => void;
  onAdded: (code: string, message: string) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [categoryCode, setCategoryCode] = useState(categories[0]?.code ?? "");
  const [refused, setRefused] = useState<ActionState>(null);

  async function add() {
    const body = new FormData();
    body.set("code", code);
    body.set("name", name);
    body.set("categoryCode", categoryCode);
    onAdding(true);
    setRefused(null);
    let answer: ActionState;
    try {
      answer = await addKeywordAction(null, body);
    } catch {
      answer = { ok: false, message: "เพิ่มไม่ได้ ลองใหม่อีกครั้ง" };
    }
    onAdding(false);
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
            disabled={disabled}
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
            disabled={disabled}
            onChange={(event) => setName(event.target.value)}
            className={field}
          />
        </label>
        <label className={`text-xs ${mutedText}`}>
          หมวดใหญ่
          <select
            value={categoryCode}
            disabled={disabled}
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
        disabled={disabled || !code || !name.trim()}
        onClick={add}
        className={`h-9 px-4 text-sm ${outlineButton}`}
      >
        {adding ? "กำลังเพิ่ม…" : "เพิ่มคำค้น"}
      </button>
      <ActionMessage state={refused} themed />
    </div>
  );
}
