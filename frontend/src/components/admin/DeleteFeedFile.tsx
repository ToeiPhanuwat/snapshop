import { Trash2 } from "lucide-react";
import { useId, useRef } from "react";
import { mutedText, outlineButton } from "./productLook";

/** Deletes the stored feed file, after asking: another one can only come from Shopee. */
export function DeleteFeedFile({ action, disabled }: { action: () => void; disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  return (
    <form action={action} onSubmit={() => dialog.current?.close()}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => dialog.current?.showModal()}
        className={`inline-flex h-9 items-center gap-2 px-3 text-sm ${outlineButton}`}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        ลบไฟล์
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 backdrop:bg-black/60 light:border-slate-200 light:bg-white light:text-slate-800"
      >
        <h3 id={headingId} className="font-semibold">
          ลบไฟล์ feed ในเครื่อง?
        </h3>
        <p className={`mt-2 text-sm ${mutedText}`}>ถ้าจะใช้อีกต้องโหลดใหม่จาก Shopee ซึ่งอาจถูกจำกัด (429)</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className={`h-10 px-4 text-sm ${outlineButton}`}>
            เก็บไว้
          </button>
          <button className="h-10 cursor-pointer rounded-xl bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700">ลบไฟล์</button>
        </div>
      </dialog>
    </form>
  );
}
