"use client";

import { Ban, ChevronDown, CircleAlert, ImageUp, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { lookupImageTargetsAction, uploadImageAction } from "@/app/admin/actions";
import { itemIdTextOf, parseItemId } from "@/lib/imageFile";
import { answerFor, idToAsk, isWaiting, queueOf, rivalsOf, targetOf, type PictureState, type QueuedPicture } from "@/lib/imageQueue";
import { pageOf } from "@/lib/paging";
import { chosenFolderFiles, droppedParts, filesIn, sortPicked, type PickedFile } from "@/lib/pictureFolder";
import { useFileDrop } from "@/lib/useFileDrop";
import { EmptyList } from "./AdminTable";
import { DropOverlay } from "./DropOverlay";
import { ImageDropZone } from "./ImageDropZone";
import { ImageGroupCards, inGroup, type ShownGroup } from "./ImageGroupCards";
import { ImageImportBar, type ImportProgress, type ImportResult } from "./ImageImportBar";
import { ImageIntakeNotice, type Intake } from "./ImageIntakeNotice";
import { ImageQueueRow, QUEUE_GRID } from "./ImageQueueRow";
import { mutedText, outlineButton, panel, TONE } from "./productLook";
import { PageSizeLinks, TablePagination } from "./TablePagination";

/** What the page is busy with, one thing at a time; it takes no picture and no change meanwhile. */
type PageTask = { name: "reading"; folders: string[] } | ({ name: "importing" } & ImportProgress);

/** Which of the pictures are shown. */
interface View {
  group: ShownGroup;
  page: number;
  size: number;
}

/** Up to this many pictures the list has no pages, and nothing on it speaks of pages. */
const USUAL_PAGE_SIZE = 50;

const smallButton = `inline-flex h-8 items-center gap-1.5 px-2.5 text-xs ${outlineButton}`;

let nextId = 0;

const queued = (one: PickedFile): QueuedPicture => {
  const idText = itemIdTextOf(one.file.name);
  return {
    ...one,
    id: nextId++,
    previewUrl: URL.createObjectURL(one.file),
    // A name like IMG_2041 is no wrong id to correct but none at all
    idText: parseItemId(idText) === null ? "" : idText,
    state: { name: "checking" },
  };
};

/**
 * Picks pictures or whole folders of them, reads each file name as an item id, shows which item each picture would
 * go to, and imports the matched ones one by one. A second import for an item replaces its picture.
 */
export function ImageUploader() {
  const [pictures, setPictures] = useState<QueuedPicture[]>([]);
  const [task, setTask] = useState<PageTask | null>(null);
  const [intake, setIntake] = useState<Intake | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [view, setView] = useState<View>({ group: "all", page: 0, size: USUAL_PAGE_SIZE });
  const stopped = useRef(false);
  const picker = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const latest = useRef(pictures);
  const busy = task !== null;
  const dragged = useFileDrop({ busy, onDrop: receive });

  useEffect(() => {
    latest.current = pictures;
  }, [pictures]);
  // Next.js keeps the list of a page that is left and shows it again later: the previews are freed in between and
  // made anew. Rows removed earlier free their own.
  useEffect(() => {
    const renewed = new Map(latest.current.map(({ id, file }) => [id, URL.createObjectURL(file)]));
    if (renewed.size) {
      setPictures((current) => current.map((picture) => ({ ...picture, previewUrl: renewed.get(picture.id) ?? picture.previewUrl })));
    }
    return () => latest.current.forEach((picture) => URL.revokeObjectURL(picture.previewUrl));
  }, []);

  const rows = queueOf(pictures);
  const shown = inGroup(rows, view.group);
  const { page, rows: onPage } = pageOf(shown, view);
  const paged = shown.length > Math.min(view.size, USUAL_PAGE_SIZE);
  const unknown = pictures.filter((picture) => picture.state.name === "unknown");
  const unanswered = pictures.filter((picture) => picture.state.name === "unanswered");

  function showGroup(group: ShownGroup) {
    setView((current) => ({ ...current, group, page: 0 }));
  }

  function turnTo(next: View) {
    setView(next);
    list.current?.scrollIntoView({ block: "start" });
  }

  function receive(drag: DataTransfer) {
    const { folders, files } = droppedParts(drag);
    if (folders.length === 0) {
      add(files, []);
    } else {
      void readFolders(folders, files);
    }
  }

  async function readFolders(folders: FileSystemDirectoryEntry[], files: PickedFile[]) {
    const names = folders.map((folder) => folder.name);
    setTask({ name: "reading", folders: names });
    setIntake(null);
    const found = await Promise.all(folders.map(filesIn)).catch(() => null);
    setTask(null);
    if (found) {
      add([...files, ...found.flat()], names);
    } else {
      report({ kind: "unreadable", folders: names });
    }
  }

  function add(picked: PickedFile[], folders: string[]) {
    if (picked.length === 0 && folders.length === 0) {
      return;
    }
    const sorted = sortPicked(picked);
    if ("tooMany" in sorted) {
      report({ kind: "tooMany", folders, count: sorted.tooMany });
      return;
    }
    const added = sorted.pictures.map(queued);
    report({ kind: "taken", folders, added: added.length, refused: sorted.refused, skipped: sorted.skipped });
    if (added.length) {
      setResult(null);
      showGroup("all");
      setPictures((current) => [...current, ...added]);
      void check(added);
    }
  }

  /** Pictures may be dropped with the notice scrolled away. */
  function report(next: Intake) {
    setIntake(next);
    picker.current?.scrollIntoView({ block: "nearest" });
  }

  async function check(asked: QueuedPicture[]) {
    const ids = asked.map(idToAsk).filter((id) => id !== null);
    const known = ids.length ? await lookupImageTargetsAction(ids).catch(() => null) : [];
    const askedText = new Map(asked.map((picture) => [picture.id, picture.idText]));
    setPictures((current) =>
      current.map((picture) =>
        // an id corrected meanwhile waits for its own answer
        picture.state.name === "checking" && askedText.get(picture.id) === picture.idText
          ? { ...picture, state: answerFor(picture.idText, known) }
          : picture,
      ),
    );
  }

  function checkAgain(again: QueuedPicture[]) {
    const asked = again.map((picture): QueuedPicture => ({ ...picture, state: { name: "checking" } }));
    const byId = new Map(asked.map((picture) => [picture.id, picture]));
    setPictures((current) => current.map((picture) => byId.get(picture.id) ?? picture));
    void check(asked);
  }

  function editId(picture: QueuedPicture, text: string) {
    const idText = text.trim();
    // the same id is asked again only when the last look-up got no answer
    if (idText !== picture.idText || picture.state.name === "unanswered") {
      checkAgain([{ ...picture, idText }]);
    }
  }

  function remove(gone: QueuedPicture[]) {
    gone.forEach((picture) => URL.revokeObjectURL(picture.previewUrl));
    const ids = new Set(gone.map((picture) => picture.id));
    setPictures((current) => current.filter((picture) => !ids.has(picture.id)));
    if (gone.length === pictures.length) {
      setIntake(null);
      setResult(null);
      showGroup("all");
    }
  }

  function clearDone() {
    remove(pictures.filter((picture) => picture.state.name === "done"));
    setResult(null);
    showGroup("all");
  }

  async function importWaiting() {
    const waiting = rows.filter(isWaiting).map((row) => row.picture);
    const total = waiting.length;
    let imported = 0;
    let tried = 0;
    stopped.current = false;
    setIntake(null);
    setResult(null);
    showGroup("all");
    for (const picture of waiting) {
      const target = targetOf(picture);
      if (stopped.current || !target) {
        break;
      }
      setTask({ name: "importing", done: tried, total, stopping: false });
      become(picture, { name: "importing", target });
      const body = new FormData();
      body.set("itemId", String(target.itemId));
      body.set("file", picture.file);
      const answer = await uploadImageAction(body).catch(() => ({ ok: false as const, message: "นำเข้าไม่สำเร็จ ลองใหม่อีกครั้ง" }));
      become(picture, answer.ok ? { name: "done", target } : { name: "failed", target, reason: answer.message });
      tried++;
      if (answer.ok) {
        imported++;
      }
    }
    setTask(null);
    setResult({ imported, failed: tried - imported, left: total - tried });
  }

  function become({ id }: QueuedPicture, state: PictureState) {
    setPictures((current) => current.map((picture) => (picture.id === id ? { ...picture, state } : picture)));
  }

  function stop() {
    stopped.current = true;
    setTask((current) => (current?.name === "importing" ? { ...current, stopping: true } : current));
  }

  return (
    <>
      {dragged ? <PictureDropOverlay task={task} /> : null}
      <section ref={picker} aria-label="เพิ่มรูป" className={`scroll-mt-4 space-y-3 ${pictures.length ? "" : `p-4 sm:p-5 ${panel}`}`}>
        <ImageDropZone
          compact={pictures.length > 0}
          disabled={busy}
          reading={task?.name === "reading" ? task.folders : null}
          onFiles={(files) => add(files.map((file) => ({ file, folder: "" })), [])}
          onFolder={(files) => {
            const picked = chosenFolderFiles(files);
            add(picked, picked.slice(0, 1).map(({ folder }) => folder.split("/")[0]));
          }}
        />
        {intake ? <ImageIntakeNotice intake={intake} onClose={() => setIntake(null)} /> : null}
        {pictures.length ? null : <NamingRules />}
      </section>

      {pictures.length ? (
        <section ref={list} aria-label="รายการรูป" className="scroll-mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">รายการรูป</h2>
            <div className="flex flex-wrap gap-2">
              {unknown.length ? (
                <button type="button" disabled={busy} onClick={() => remove(unknown)} className={smallButton}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  {`เอารูปที่ไม่พบรหัสออก (${unknown.length})`}
                </button>
              ) : null}
              <button type="button" disabled={busy} onClick={() => remove(pictures)} className={smallButton}>
                ล้างทั้งหมด
              </button>
            </div>
          </div>
          <ImageGroupCards rows={rows} chosen={view.group} onChoose={showGroup} />
          {paged ? (
            <div className="flex justify-end">
              <PageSizeLinks filters={{ ...view, page }} onChange={setView} />
            </div>
          ) : null}
          {unanswered.length ? (
            <div role="status" className={`flex flex-col gap-3 rounded-xl border p-3 text-sm sm:flex-row sm:items-center ${TONE.amber}`}>
              <p className="flex min-w-0 flex-1 items-start gap-2">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {`ตรวจรหัสไม่ได้ ${unanswered.length} รูป เพราะระบบไม่ตอบ รูปยังอยู่ครบ`}
              </p>
              <button type="button" disabled={busy} onClick={() => checkAgain(unanswered)} className={`justify-center ${smallButton}`}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                ตรวจอีกครั้ง
              </button>
            </div>
          ) : null}
          {shown.length === 0 ? (
            <EmptyList text="ไม่มีรูปในสถานะนี้" />
          ) : (
            <div className={panel}>
              <div
                aria-hidden="true"
                className={`hidden rounded-t-2xl border-b border-slate-800 bg-slate-800/50 px-4 py-3 text-center text-[11px] font-semibold light:border-slate-200 light:bg-slate-50 ${mutedText} ${QUEUE_GRID}`}
              >
                <span>รูปเดิม → รูปใหม่</span>
                <span>สินค้า</span>
                <span>รหัสสินค้า (แก้ได้)</span>
                <span>สถานะ</span>
              </div>
              <ul>
                {onPage.map((row) => (
                  <ImageQueueRow
                    key={row.picture.id}
                    row={row}
                    importing={task?.name === "importing"}
                    disabled={busy}
                    onEditId={(text) => editId(row.picture, text)}
                    onChoose={() => remove(rivalsOf(row.picture, pictures))}
                    onRemove={() => remove([row.picture])}
                  />
                ))}
              </ul>
            </div>
          )}
          {paged ? <TablePagination filters={{ ...view, page }} onChange={turnTo} total={shown.length} unit="รูป" /> : null}
          <ImageImportBar
            rows={rows}
            severalPages={rows.length > view.size}
            progress={task?.name === "importing" ? task : null}
            result={result}
            disabled={busy}
            onImport={importWaiting}
            onStop={stop}
            onClearDone={clearDone}
          />
        </section>
      ) : null}
    </>
  );
}

function PictureDropOverlay({ task }: { task: PageTask | null }) {
  if (task) {
    const text = task.name === "reading" ? "รอให้อ่านโฟลเดอร์เสร็จก่อน" : "รอให้นำเข้าเสร็จก่อน";
    return <DropOverlay tone="amber" icon={Ban} title="ตอนนี้วางรูปไม่ได้" text={text} />;
  }
  return <DropOverlay tone="orange" icon={ImageUp} title="วางรูปหรือโฟลเดอร์ได้เลย" text="จะเพิ่มเข้ารายการให้ตรวจ ยังไม่นำเข้าทันที" />;
}

function NamingRules() {
  return (
    <details open className={`group text-xs ${mutedText}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1">
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
        ตั้งชื่อไฟล์อย่างไร
      </summary>
      <ul className="mt-1 list-disc space-y-1.5 pl-5 leading-relaxed">
        <li>
          ใช้รหัสสินค้าเป็นชื่อไฟล์ เช่น{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 font-[family-name:var(--font-jetbrains),monospace] text-[11px] text-orange-400 light:bg-slate-100 light:text-orange-700">
            23456789012.jpg
          </code>{" "}
          ถ้าชื่อผิด แก้รหัสในรายการได้ ไม่ต้องเปลี่ยนชื่อไฟล์
        </li>
        <li>ชื่อโฟลเดอร์ตั้งอย่างไรก็ได้ ระบบอ่านรูปในโฟลเดอร์ย่อยทุกชั้น และข้ามไฟล์ที่ไม่ใช่รูป</li>
        <li>1 สินค้าเก็บ 1 รูป นำเข้าซ้ำจะแทนรูปเดิม</li>
        <li>สินค้าที่มีรูปจาก feed เว็บจะแสดงรูปจาก feed ก่อน</li>
        <li>
          ดูว่าสินค้าไหนยังไม่มีรูปได้ที่{" "}
          <Link href="/admin/image-export" className="text-orange-400 underline underline-offset-2 light:text-orange-700">
            Export รหัสไม่มีรูป
          </Link>
        </li>
      </ul>
    </details>
  );
}
