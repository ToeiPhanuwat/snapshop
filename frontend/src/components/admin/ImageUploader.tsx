"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { lookupImageTargetsAction, uploadImageAction } from "@/app/admin/actions";
import { ProductImage } from "@/components/product/ProductImage";
import { formatBytes, IMAGE_TYPES, imageFileProblem, itemIdTextOf, parseItemId } from "@/lib/imageFile";
import type { ProductImageTarget } from "@/types/api";

type Status = "checking" | "matched" | "unmatched" | "uploading" | "success" | "error";

interface QueueItem {
  key: string;
  file: File;
  previewUrl: string;
  itemIdText: string;
  target: ProductImageTarget | null;
  status: Status;
  message?: string;
}

type Notice = { tone: "ok" | "error"; lines: string[] } | null;

const LOCKED: Status[] = ["uploading", "success"];
const LOOKUP_FAILED = "ตรวจรหัสสินค้าไม่สำเร็จ — กด Enter ในช่องรหัสเพื่อตรวจอีกครั้ง";

let nextKey = 0;

/**
 * Picks picture files, reads each file name as an item id, shows which item each picture would go to, and uploads
 * the matched ones one by one. A second upload for an item replaces its picture.
 */
export function ImageUploader() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const itemsRef = useRef(items);

  // the previews are freed when the page is left; rows removed earlier free their own
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), []);

  /** Looks the items' ids up and marks each matched or not; a later edit of the same row wins over this answer. */
  async function resolve(rows: QueueItem[]) {
    const ids = rows.map((row) => parseItemId(row.itemIdText)).filter((id): id is number => id !== null);
    let targets: ProductImageTarget[] = [];
    let failed = false;
    try {
      targets = await lookupImageTargetsAction(ids);
    } catch {
      failed = true;
    }
    const asked = new Map(rows.map((row) => [row.key, row.itemIdText]));
    setItems((current) =>
      current.map((item) => {
        if (asked.get(item.key) !== item.itemIdText || item.status !== "checking") {
          return item;
        }
        if (failed) {
          return { ...item, status: "unmatched", message: LOOKUP_FAILED };
        }
        const target = targets.find((t) => t.itemId === parseItemId(item.itemIdText)) ?? null;
        return { ...item, target, status: target ? "matched" : "unmatched" };
      }),
    );
  }

  function addFiles(files: FileList | File[]) {
    const problems: string[] = [];
    const added: QueueItem[] = [];
    for (const file of Array.from(files)) {
      const problem = imageFileProblem(file);
      if (problem) {
        problems.push(problem);
        continue;
      }
      added.push({
        key: `img-${nextKey++}`,
        file,
        previewUrl: URL.createObjectURL(file),
        itemIdText: itemIdTextOf(file.name),
        target: null,
        status: "checking",
      });
    }
    if (problems.length) {
      setNotice({ tone: "error", lines: problems });
    } else if (added.length) {
      setNotice({ tone: "ok", lines: [`เพิ่มรูปเข้ารายการแล้ว ${added.length} รูป`] });
    }
    if (added.length) {
      setItems((current) => [...current, ...added]);
      void resolve(added);
    }
  }

  function editItemId(key: string, text: string) {
    const row = items.find((item) => item.key === key);
    // the same id is asked again only when its last look-up failed
    if (!row || LOCKED.includes(row.status) || (row.itemIdText === text.trim() && row.message !== LOOKUP_FAILED)) {
      return;
    }
    const edited: QueueItem = { ...row, itemIdText: text.trim(), target: null, status: "checking", message: undefined };
    setItems((current) => current.map((item) => (item.key === key ? edited : item)));
    void resolve([edited]);
  }

  function removeWhere(drop: (item: QueueItem) => boolean) {
    items.filter(drop).forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setItems((current) => current.filter((item) => !drop(item)));
  }

  async function uploadAll() {
    const queue = items.filter((item) => item.status === "matched" || item.status === "error");
    if (queue.length === 0) {
      return;
    }
    setUploading(true);
    setNotice(null);
    setProgress({ done: 0, total: queue.length });
    let succeeded = 0;
    for (const [index, row] of queue.entries()) {
      update(row.key, { status: "uploading", message: undefined });
      const body = new FormData();
      body.set("itemId", String(row.target!.itemId));
      body.set("file", row.file);
      try {
        const result = await uploadImageAction(body);
        if (result.ok) {
          succeeded++;
          update(row.key, { status: "success", target: result.target });
        } else {
          update(row.key, { status: "error", message: result.message });
        }
      } catch {
        update(row.key, { status: "error", message: "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง" });
      }
      setProgress({ done: index + 1, total: queue.length });
    }
    setUploading(false);
    const failed = queue.length - succeeded;
    setNotice(
      failed
        ? { tone: "error", lines: [`อัปเดตสำเร็จ ${succeeded} รูป, ไม่สำเร็จ ${failed} รูป (กดอัปโหลดอีกครั้งเพื่อลองใหม่)`] }
        : { tone: "ok", lines: [`อัปเดตรูปสินค้าสำเร็จ ${succeeded} รูป`] },
    );
  }

  function update(key: string, change: Partial<QueueItem>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    if (!uploading && event.dataTransfer.files.length) {
      addFiles(event.dataTransfer.files);
    }
  }

  const count = (status: Status) => items.filter((item) => item.status === status).length;
  const ready = count("matched") + count("error");

  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-sky-50 p-3 text-sm text-zinc-700 ring-1 ring-sky-200">
        ตั้ง<strong>ชื่อไฟล์ (ไม่รวมนามสกุล)</strong>เป็น<strong>รหัสสินค้า (item_id)</strong> เช่น{" "}
        <code className="rounded bg-white px-1 font-mono text-xs">23456789012.jpg</code> จะเป็นรูปของรายการรหัส{" "}
        <code className="rounded bg-white px-1 font-mono text-xs">23456789012</code> (แก้รหัสในตารางได้ก่อนอัปโหลด) —
        อัปโหลดซ้ำจะแทนรูปเดิม; ถ้ารายการมีรูปจาก feed เว็บจะแสดงรูป feed ก่อน
      </p>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed bg-white p-8 text-center transition ${
          dragging ? "border-orange-500 bg-orange-50" : "border-zinc-300 hover:border-orange-400"
        } ${uploading ? "pointer-events-none opacity-60" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="size-10 text-orange-600" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M12 16V4m0 0-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
        </svg>
        <span className="font-medium">
          ลากไฟล์รูปมาวางที่นี่ หรือ <span className="text-orange-700 underline">คลิกเพื่อเลือกไฟล์</span>
        </span>
        <span className="text-xs text-zinc-500">เลือกได้หลายรูป · JPG, PNG, WEBP ไม่เกิน 5MB ต่อรูป</span>
        <input
          type="file"
          multiple
          accept={IMAGE_TYPES.join(",")}
          disabled={uploading}
          aria-label="เลือกไฟล์รูปสินค้า"
          className="sr-only"
          onChange={(event) => {
            if (event.target.files?.length) addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </label>

      {notice ? (
        <div role="status" className={`text-sm ${notice.tone === "ok" ? "text-emerald-700" : "text-rose-700"}`}>
          {notice.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500">ยังไม่มีรูปที่รออัปโหลด</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-zinc-200">
            <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <Stat label="ทั้งหมด" value={items.length} />
              <Stat label="พบรหัสสินค้า" value={count("matched")} className="text-emerald-700" />
              <Stat label="ไม่พบรหัสสินค้า" value={count("unmatched")} className="text-rose-700" />
              <Stat label="อัปเดตสำเร็จ" value={count("success")} className="text-sky-700" />
            </dl>
            <div className="flex flex-wrap gap-2">
              {count("unmatched") > 0 && !uploading ? (
                <button type="button" onClick={() => removeWhere((item) => item.status === "unmatched")} className="rounded-lg px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50">
                  ลบรายการที่ไม่พบรหัส
                </button>
              ) : null}
              <button type="button" disabled={uploading} onClick={() => removeWhere(() => true)} className="rounded-lg px-3 py-2 text-sm text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50 disabled:opacity-50">
                ล้างทั้งหมด
              </button>
              <button
                type="button"
                disabled={uploading || ready === 0}
                onClick={uploadAll}
                className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {uploading ? "กำลังอัปโหลด…" : `อัปโหลดรูปที่พบรหัส (${ready})`}
              </button>
            </div>
          </div>

          {progress ? (
            <div className="space-y-1" aria-label="ความคืบหน้า">
              <div className="flex justify-between text-xs text-zinc-600">
                <span>{uploading ? `กำลังอัปโหลด ${progress.done + 1}/${progress.total}` : "เสร็จแล้ว"}</span>
                <span>{Math.round((progress.done / progress.total) * 100)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-200">
                <div className="h-2 rounded-full bg-orange-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-zinc-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-3 py-2">รูปใหม่</th>
                  <th className="px-3 py-2">ไฟล์</th>
                  <th className="px-3 py-2">รหัสสินค้า (แก้ได้)</th>
                  <th className="px-3 py-2">สินค้าในระบบ (รูปที่เว็บแสดงตอนนี้)</th>
                  <th className="px-3 py-2">สถานะ</th>
                  <th className="px-3 py-2"><span className="sr-only">ลบ</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {items.map((item) => (
                  <Row
                    key={item.key}
                    item={item}
                    locked={uploading || LOCKED.includes(item.status)}
                    onEdit={(text) => editItemId(item.key, text)}
                    onRemove={() => removeWhere((other) => other.key === item.key)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, className = "" }: { label: string; value: number; className?: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-zinc-500">{label}</dt>
      <dd className={`font-semibold ${className}`}>{value}</dd>
    </div>
  );
}

function Row({ item, locked, onEdit, onRemove }: { item: QueueItem; locked: boolean; onEdit: (text: string) => void; onRemove: () => void }) {
  const t = item.target;
  const shown = t?.feedImageUrl ?? t?.uploadedImageUrl ?? null;
  return (
    <tr className={item.status === "unmatched" ? "bg-rose-50/50" : ""}>
      <td className="px-3 py-2">
        <div className="size-12 overflow-hidden rounded-lg ring-1 ring-zinc-200">
          <ProductImage src={item.previewUrl} alt={item.file.name} />
        </div>
      </td>
      <td className="px-3 py-2">
        <p className="max-w-48 truncate font-medium" title={item.file.name}>{item.file.name}</p>
        <p className="text-xs text-zinc-500">{formatBytes(item.file.size)}</p>
      </td>
      <td className="px-3 py-2">
        <input
          type="text"
          inputMode="numeric"
          defaultValue={item.itemIdText}
          disabled={locked}
          aria-label={`รหัสสินค้าของ ${item.file.name}`}
          onBlur={(event) => onEdit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className={`w-40 rounded-lg px-2 py-1 font-mono ring-1 disabled:bg-zinc-100 ${t ? "ring-emerald-300" : "ring-rose-300"}`}
        />
      </td>
      <td className="px-3 py-2">
        {t ? (
          <div className="flex items-center gap-3">
            <div className="size-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-zinc-200">
              <ProductImage key={shown} src={shown} alt={t.displayName} />
            </div>
            <div className="min-w-0">
              <p className="max-w-72 truncate font-medium" title={t.displayName}>{t.displayName}</p>
              <p className="text-xs text-zinc-500">
                {t.shopName} · {t.feedImageUrl ? "เว็บแสดงรูปจาก feed" : t.uploadedImageUrl ? "รูปที่อัปโหลด" : "ยังไม่มีรูป"}
              </p>
            </div>
          </div>
        ) : item.status === "checking" ? (
          <span className="text-xs text-zinc-500">กำลังตรวจรหัส…</span>
        ) : item.message === LOOKUP_FAILED ? (
          <span className="text-xs text-rose-700">ยังไม่รู้ว่ามีรหัสนี้หรือไม่</span>
        ) : (
          <span className="text-xs text-rose-700">ไม่พบสินค้ารหัส &quot;{item.itemIdText || "-"}&quot; ในระบบ</span>
        )}
      </td>
      <td className="px-3 py-2">
        <StatusBadge status={item.status} message={item.message} />
      </td>
      <td className="px-3 py-2 text-right">
        <button type="button" onClick={onRemove} disabled={locked} className="rounded px-2 py-1 text-zinc-400 hover:text-rose-700 disabled:opacity-30" aria-label={`ลบ ${item.file.name}`}>
          ✕
        </button>
      </td>
    </tr>
  );
}

const BADGES: Record<Status, { text: string; className: string }> = {
  checking: { text: "กำลังตรวจ…", className: "bg-zinc-100 text-zinc-600" },
  matched: { text: "พบรหัสสินค้า", className: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  unmatched: { text: "ไม่พบรหัสสินค้า", className: "bg-rose-50 text-rose-700 ring-1 ring-rose-200" },
  uploading: { text: "กำลังอัปโหลด…", className: "bg-sky-50 text-sky-700 ring-1 ring-sky-200" },
  success: { text: "อัปเดตสำเร็จ", className: "bg-sky-600 text-white" },
  error: { text: "ไม่สำเร็จ", className: "bg-rose-600 text-white" },
};

function StatusBadge({ status, message }: { status: Status; message?: string }) {
  const badge = BADGES[status];
  return (
    <div className="space-y-1">
      <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>{badge.text}</span>
      {message ? <p className="max-w-48 text-xs text-rose-700">{message}</p> : null}
    </div>
  );
}
