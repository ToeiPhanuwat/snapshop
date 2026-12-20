"use client";

import { CircleCheck, Copy, Download, ImageOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { completeness, exportJson, missingImagesOf } from "@/lib/missingImages";
import type { MissingImages } from "@/types/api";

const FILE_NAME = "missing-images-by-brand.json";
const TOAST_MS = 2500;

function download(content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}

/** Exports the ids of items without a picture, for one brand or all. Everything is already in the page. */
export function MissingImageExport({ brands }: { brands: MissingImages[] }) {
  const [brand, setBrand] = useState("");
  const [pretty, setPretty] = useState(true);
  const [copying, setCopying] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const { total, itemIds } = missingImagesOf(brands, brand);
  const json = exportJson(itemIds, pretty);
  const locked = copying || itemIds.length === 0;

  function say(message: string) {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), TOAST_MS);
  }

  async function copy() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(json);
      say("คัดลอก JSON เรียบร้อยแล้ว");
    } catch {
      say("คัดลอกไม่ได้ ใช้ปุ่มดาวน์โหลดแทน");
    }
    setCopying(false);
  }

  return (
    <>
      <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-xs light:border-slate-200 light:bg-white">
        <div className="border-b border-slate-800 bg-gradient-to-br from-slate-800/60 to-slate-900 p-6 sm:p-8 light:border-slate-100 light:from-slate-50 light:to-white">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-400 light:bg-amber-100 light:text-amber-600">
              <ImageOff className="size-6" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h1 className="text-lg font-semibold text-slate-100 sm:text-xl light:text-slate-900">
                ส่งออกรหัสสินค้าที่ยังไม่มีรูปภาพ
              </h1>
              <p className="mt-1 text-sm text-slate-400 light:text-slate-500">
                ระบบตรวจพบสินค้าที่ขาดรูปภาพหลัก (Missing Thumbnail) พร้อมสร้างไฟล์ JSON เพื่อนำไปให้ทีมกราฟิกหรืออัปเดตผ่าน API
              </p>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-3.5 light:border-slate-200/80 light:bg-white">
              <dt className="text-xs text-slate-400 light:text-slate-500">สินค้าทั้งหมด</dt>
              <dd className="mt-0.5 text-lg font-semibold text-slate-100 sm:text-xl light:text-slate-900">
                {total.toLocaleString("en-US")}
              </dd>
            </div>
            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 light:border-amber-200/70 light:bg-amber-50/70">
              <dt className="text-xs font-medium text-amber-300 light:text-amber-700">ไม่มีรูปภาพ</dt>
              <dd className="mt-0.5 text-lg font-bold text-amber-400 sm:text-xl light:text-amber-600">
                {itemIds.length.toLocaleString("en-US")}
              </dd>
            </div>
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-3.5 light:border-emerald-200/70 light:bg-emerald-50/70">
              <dt className="text-xs font-medium text-emerald-300 light:text-emerald-700">ความสมบูรณ์</dt>
              <dd className="mt-0.5 text-lg font-semibold text-emerald-400 sm:text-xl light:text-emerald-600">
                {completeness(total, itemIds.length)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300 light:text-slate-700">แบรนด์สินค้า (Brand)</span>
            <select
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 light:border-slate-200 light:bg-slate-50 light:text-slate-800 light:focus:bg-white"
            >
              <option value="">ทุกแบรนด์</option>
              {brands.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300 light:text-slate-700">
              <input
                type="checkbox"
                checked={pretty}
                onChange={(event) => setPretty(event.target.checked)}
                className="size-4"
              />
              จัดรูปแบบให้อ่านง่าย (Pretty Print)
            </label>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 light:bg-slate-900">
            <div className="mb-2 flex items-center justify-between font-[family-name:var(--font-jetbrains),monospace]">
              <span className="text-xs text-slate-400">ตัวอย่างไฟล์ JSON</span>
              <span className="text-[11px] text-emerald-400">{itemIds.length} รายการ</span>
            </div>
            <pre
              data-testid="json"
              tabIndex={0}
              className="json-scroll max-h-40 overflow-x-auto whitespace-pre font-[family-name:var(--font-jetbrains),monospace] text-xs text-emerald-300"
            >
              {json}
            </pre>
          </div>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                download(json);
                say(`ดาวน์โหลด ${FILE_NAME} เรียบร้อยแล้ว`);
              }}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-xs shadow-indigo-950 transition-all hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-default disabled:opacity-50 light:shadow-indigo-200"
            >
              <Download className="size-4" aria-hidden="true" />
              <span>ดาวน์โหลดไฟล์ JSON ({itemIds.length} รายการ)</span>
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={copy}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-medium text-slate-200 transition-all hover:bg-slate-800 disabled:cursor-default disabled:opacity-50 light:border-slate-200 light:bg-white light:text-slate-700 light:hover:bg-slate-50"
            >
              <Copy className="size-4" aria-hidden="true" />
              คัดลอก
            </button>
          </div>
        </div>
      </div>

      <div role="status">
        {toast ? (
          <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">
            <CircleCheck className="size-4 text-emerald-400" aria-hidden="true" />
            <span>{toast}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}
