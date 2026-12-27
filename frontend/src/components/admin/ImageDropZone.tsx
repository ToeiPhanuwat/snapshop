import { FolderOpen, ImageIcon, ImageUp, LoaderCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IMAGE_TYPES } from "@/lib/imageFile";
import { MAX_PICTURES_AT_ONCE } from "@/lib/pictureFolder";
import { IconTile } from "./IconTile";
import { mutedText, outlineButton, primaryButton } from "./productLook";

const LIMITS = `JPG, PNG, WEBP ไม่เกิน 5 MB ต่อรูป ครั้งละไม่เกิน ${MAX_PICTURES_AT_ONCE} รูป`;

export const quoted = (names: string[]) => names.map((name) => `“${name}”`).join(", ");

/**
 * Where pictures are chosen; drops are taken by the whole page. A browser's own window picks either files or a
 * folder, so each has its own button.
 *
 * @param compact leave the room to the list below
 * @param reading names of the folders being read, null when none is
 */
export function ImageDropZone({
  compact,
  disabled,
  reading,
  onFiles,
  onFolder,
}: {
  compact: boolean;
  disabled: boolean;
  reading: string[] | null;
  onFiles: (files: File[]) => void;
  onFolder: (files: File[]) => void;
}) {
  const frame = `rounded-2xl border-2 border-dashed border-slate-700 light:border-slate-300 ${disabled && !reading ? "opacity-60" : ""}`;
  const buttonSize = compact ? "h-10 flex-1 sm:h-9 sm:flex-none" : "h-10";
  const buttons = (
    <>
      <PickButton
        icon={ImageIcon}
        disabled={disabled}
        onPick={onFiles}
        className={`${buttonSize} ${compact ? outlineButton : `rounded-xl ${primaryButton}`}`}
      >
        เลือกรูป
      </PickButton>
      <PickButton folder icon={FolderOpen} disabled={disabled} onPick={onFolder} className={`${buttonSize} ${outlineButton}`}>
        เลือกโฟลเดอร์
      </PickButton>
    </>
  );
  const progress = reading ? <span role="status">{`กำลังอ่านโฟลเดอร์ ${quoted(reading)}…`}</span> : null;
  const spinner = "shrink-0 animate-spin p-2 text-orange-400 light:text-orange-600";

  if (compact) {
    return (
      <div className={`flex flex-col gap-3 bg-slate-900 p-3 sm:flex-row sm:items-center sm:px-4 light:bg-white ${frame}`}>
        {reading ? (
          <LoaderCircle className={`hidden size-10 sm:block ${spinner}`} aria-hidden="true" />
        ) : (
          <IconTile icon={ImageUp} tone="orange" className="hidden size-10 sm:flex" />
        )}
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium">{progress ?? "ลากรูปหรือโฟลเดอร์มาวางเพิ่มตรงไหนก็ได้ในหน้านี้"}</p>
          <p className={`mt-0.5 text-xs ${mutedText}`}>{LIMITS}</p>
        </div>
        <div className="flex shrink-0 gap-2">{buttons}</div>
      </div>
    );
  }
  return (
    <div className={`flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center ${frame}`}>
      {reading ? (
        <LoaderCircle className={`size-11 ${spinner}`} aria-hidden="true" />
      ) : (
        <IconTile icon={ImageUp} tone="orange" className="size-11" />
      )}
      <p className="mt-1 max-w-full break-words font-medium">{progress ?? "ลากรูปหรือทั้งโฟลเดอร์มาวางตรงไหนก็ได้ในหน้านี้"}</p>
      <div className="my-2 flex flex-wrap justify-center gap-2">{buttons}</div>
      <p className={`text-xs ${mutedText}`}>{LIMITS}</p>
    </div>
  );
}

function PickButton({
  folder = false,
  icon: Icon,
  disabled,
  onPick,
  className,
  children,
}: {
  folder?: boolean;
  icon: LucideIcon;
  disabled: boolean;
  onPick: (files: File[]) => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <label
      className={`flex items-center justify-center gap-2 whitespace-nowrap px-4 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-orange-500 ${disabled ? "pointer-events-none opacity-50" : ""} ${className}`}
    >
      <input
        // React knows no such attribute; in every browser the property is what makes the window pick a folder
        ref={(input) => {
          if (input) input.webkitdirectory = folder;
        }}
        type="file"
        multiple
        accept={folder ? undefined : IMAGE_TYPES.join(",")}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          onPick([...(event.target.files ?? [])]);
          // Without this the browser stays silent when the same files are chosen again
          event.target.value = "";
        }}
      />
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </label>
  );
}
