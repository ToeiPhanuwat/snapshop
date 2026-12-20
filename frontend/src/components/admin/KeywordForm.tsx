"use client";

import { useState } from "react";
import { addKeywordAction, type ActionState } from "@/app/admin/actions";
import type { Category } from "@/types/api";
import { ActionMessage } from "./ActionMessage";

const field = "block w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 disabled:opacity-50";

/** Adds a search keyword under a shop category. The code cannot be changed later, so it is kept to valid letters. */
export function KeywordForm({ categories, onAdded }: { categories: Category[]; onAdded: (code: string) => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [categoryCode, setCategoryCode] = useState(categories[0]?.code ?? "");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<ActionState>(null);

  async function add() {
    const body = new FormData();
    body.set("code", code);
    body.set("name", name);
    body.set("categoryCode", categoryCode);
    setBusy(true);
    setState(null);
    let answer: ActionState;
    try {
      answer = await addKeywordAction(null, body);
    } catch {
      answer = { ok: false, message: "เพิ่มไม่ได้ ลองใหม่อีกครั้ง" };
    }
    setBusy(false);
    setState(answer);
    if (answer?.ok) {
      setCode("");
      setName("");
      onAdded(code);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="block text-xs text-zinc-500">รหัส (A-Z, 0-9, _) เช่น EUCERIN</span>
          <input
            value={code}
            maxLength={32}
            disabled={busy}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-zinc-500">ชื่อที่แสดงบนเว็บ เช่น Eucerin</span>
          <input
            value={name}
            maxLength={60}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            className={field}
          />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-zinc-500">หมวดใหญ่</span>
          <select
            value={categoryCode}
            disabled={busy}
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
        disabled={busy || !code || !name.trim()}
        onClick={add}
        className="rounded-lg px-4 py-2 text-sm ring-1 ring-inset ring-zinc-300 disabled:opacity-50"
      >
        {busy ? "กำลังเพิ่ม…" : "เพิ่มคำค้น"}
      </button>
      <ActionMessage state={state} />
    </div>
  );
}
