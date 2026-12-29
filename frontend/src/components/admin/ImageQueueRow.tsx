import { ArrowRight, Check, CircleAlert, CircleCheck, CircleHelp, CircleX, Copy, Folder, ImageIcon, LoaderCircle, X, type LucideIcon } from "lucide-react";
import { ProductImage } from "@/components/product/ProductImage";
import { picturePlaceholder } from "@/components/ui/styles";
import { formatBytes, itemIdTextOf, parseItemId } from "@/lib/imageFile";
import { targetOf, type QueuedPicture, type QueueRow } from "@/lib/imageQueue";
import { pathOf } from "@/lib/pictureFolder";
import { inputBox, mutedText, outlineButton, pill, rowIcon, TONE } from "./productLook";

/** Columns of the list on a wide screen; a narrower one stacks a row's parts. */
export const QUEUE_GRID = "lg:grid lg:grid-cols-[10.5rem_1fr_11.5rem_11.5rem_2rem] lg:items-center lg:gap-4";

const FEED_FIRST = "เว็บจะยังแสดงรูปจาก feed";

interface Look {
  tone: keyof typeof TONE;
  icon: LucideIcon;
  label: string;
  note?: string;
  noteTone?: keyof typeof NOTE;
}

const NOTE = { muted: mutedText, amber: "text-amber-400 light:text-amber-700", rose: "text-rose-400 light:text-rose-700" };

/** @param importing pictures are being imported, so that a ready one is waiting for its turn */
function lookOf({ picture, sameItem }: QueueRow, importing: boolean): Look {
  if (sameItem > 1) {
    return { tone: "amber", icon: Copy, label: `รหัสซ้ำ ${sameItem} รูป` };
  }
  const { state } = picture;
  switch (state.name) {
    case "checking":
      return { tone: "slate", icon: LoaderCircle, label: "กำลังตรวจรหัส" };
    case "unanswered":
      return { tone: "amber", icon: CircleAlert, label: "ตรวจรหัสไม่ได้", note: "ยังไม่รู้ว่ามีรหัสนี้หรือไม่" };
    case "unknown":
      if (picture.idText) {
        return { tone: "rose", icon: CircleX, label: "ไม่พบรหัสนี้", note: "แก้รหัสในช่อง แล้วกด Enter" };
      }
      return {
        tone: "rose",
        icon: CircleHelp,
        label: "ยังไม่มีรหัส",
        note: parseItemId(itemIdTextOf(picture.file.name)) ? "ใส่รหัสในช่อง แล้วกด Enter" : "ชื่อไฟล์ไม่ใช่รหัสสินค้า ใส่รหัสในช่อง",
      };
    case "found": {
      const look: Look = importing
        ? { tone: "slate", icon: ImageIcon, label: "รอนำเข้า" }
        : { tone: "emerald", icon: Check, label: "พร้อมนำเข้า" };
      const { feedImageUrl, uploadedImageUrl, sharedCount } = state.target;
      const shared = sharedCount > 0 ? ` อีก ${sharedCount.toLocaleString("th-TH")} รายการที่ใช้รูปนี้จะไม่มีรูปจนกว่าจะ REVIEW ใหม่` : "";
      if (feedImageUrl) {
        return { ...look, note: `${FEED_FIRST}${shared}`, noteTone: "amber" };
      }
      return uploadedImageUrl ? { ...look, note: `จะแทนรูปเดิม${shared}`, noteTone: shared ? "amber" : "muted" } : look;
    }
    case "importing":
      return { tone: "sky", icon: LoaderCircle, label: "กำลังนำเข้า" };
    case "done": {
      const look: Look = { tone: "emerald", icon: CircleCheck, label: "นำเข้าแล้ว" };
      return state.target.feedImageUrl ? { ...look, note: `เก็บไว้แล้ว ${FEED_FIRST}`, noteTone: "amber" } : look;
    }
    case "failed":
      return { tone: "rose", icon: CircleX, label: "ไม่สำเร็จ", note: state.reason, noteTone: "rose" };
  }
}

/** One picture: the one the site shows now beside the new one, the item it would go to, and what it waits for. */
export function ImageQueueRow({
  row,
  importing,
  disabled,
  onEditId,
  onChoose,
  onRemove,
}: {
  row: QueueRow;
  importing: boolean;
  disabled: boolean;
  onEditId: (idText: string) => void;
  onChoose: () => void;
  onRemove: () => void;
}) {
  const { picture } = row;
  const { file, folder, state } = picture;
  const target = targetOf(picture);
  const path = pathOf(picture);
  const look = lookOf(row, importing);
  const checking = state.name === "checking";
  const locked = disabled || state.name === "done";
  const name = target?.displayName ?? (checking ? "กำลังหาสินค้า…" : "ยังไม่รู้ว่าเป็นสินค้าไหน");
  return (
    <li className={`relative flex flex-col gap-3 border-b border-slate-800 p-4 last:border-0 lg:py-3 light:border-slate-100 ${QUEUE_GRID}`}>
      <div className="flex items-start gap-3 lg:contents">
        <div className="flex shrink-0 items-center gap-1.5">
          {target ? (
            <Picture src={target.feedImageUrl ?? target.uploadedImageUrl} alt={`รูปเดิมของ ${target.displayName}`} className="border-slate-700 light:border-slate-200" />
          ) : (
            <NoItem searching={checking} />
          )}
          <ArrowRight className={`size-4 shrink-0 ${mutedText}`} aria-hidden="true" />
          <Picture src={picture.previewUrl} alt={`รูปใหม่ ${path}`} className="border-orange-500/70 light:border-orange-400" />
        </div>
        <div className="min-w-0 flex-1 pr-6 lg:pr-0">
          <p title={name} className={`line-clamp-2 break-words text-sm ${target ? "font-medium" : mutedText}`}>
            {name}
          </p>
          {target ? <p className={`mt-0.5 truncate text-xs ${mutedText}`}>{target.shopName}</p> : null}
        </div>
      </div>
      <div className="grid grid-cols-2 items-start gap-3 lg:contents">
        <div className="min-w-0">
          <IdInput key={picture.idText} picture={picture} disabled={locked} clashing={row.sameItem > 1} onEdit={onEditId} />
          <p title={file.name} className={`mt-1 truncate text-[11px] ${mutedText}`}>{`${file.name} · ${formatBytes(file.size)}`}</p>
          {folder ? (
            <p title={folder} className={`flex items-center gap-1 text-[11px] ${mutedText}`}>
              <Folder className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{folder}</span>
            </p>
          ) : null}
        </div>
        <div className="min-w-0 space-y-1.5">
          <span className={`${pill} ${TONE[look.tone]}`}>
            <look.icon className={`size-3 ${look.icon === LoaderCircle ? "animate-spin" : ""}`} aria-hidden="true" />
            {look.label}
          </span>
          {look.note ? <p className={`break-words text-xs ${NOTE[look.noteTone ?? "muted"]}`}>{look.note}</p> : null}
          {row.sameItem > 1 ? (
            <button type="button" disabled={disabled} onClick={onChoose} className={`flex h-8 items-center gap-1.5 px-2.5 text-xs ${outlineButton}`}>
              <Check className="size-3.5" aria-hidden="true" />
              ใช้รูปนี้
            </button>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        disabled={locked}
        onClick={onRemove}
        aria-label={`เอา ${path} ออก`}
        title="เอาออกจากรายการ"
        className={`absolute right-2 top-2 justify-self-center lg:static ${rowIcon}`}
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </li>
  );
}

function IdInput({
  picture,
  disabled,
  clashing,
  onEdit,
}: {
  picture: QueuedPicture;
  disabled: boolean;
  clashing: boolean;
  onEdit: (idText: string) => void;
}) {
  const wrong = picture.state.name === "unknown";
  const ring = wrong ? "ring-1 ring-rose-500" : clashing ? "ring-1 ring-amber-500" : "";
  return (
    <input
      type="text"
      inputMode="numeric"
      defaultValue={picture.idText}
      placeholder="ใส่รหัสสินค้า"
      disabled={disabled}
      aria-label={`รหัสสินค้าของ ${pathOf(picture)}`}
      aria-invalid={wrong}
      onBlur={(event) => onEdit(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      className={`h-9 w-full font-[family-name:var(--font-jetbrains),monospace] disabled:opacity-60 ${inputBox} ${ring}`}
    />
  );
}

function Picture({ src, alt, className }: { src: string | null; alt: string; className: string }) {
  return (
    <span className={`block size-16 shrink-0 overflow-hidden rounded-xl border bg-white ${className}`}>
      <ProductImage src={src} alt={alt} placeholderClassName={`${picturePlaceholder} [&_span]:text-[10px] [&_svg]:size-5`} />
    </span>
  );
}

/** Takes the place of the item's picture while no item is known. */
function NoItem({ searching }: { searching: boolean }) {
  const Icon = searching ? LoaderCircle : CircleHelp;
  return (
    <span className={`flex size-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-700 light:border-slate-300 ${mutedText}`}>
      <Icon className={`size-5 ${searching ? "animate-spin" : ""}`} aria-hidden="true" />
    </span>
  );
}
