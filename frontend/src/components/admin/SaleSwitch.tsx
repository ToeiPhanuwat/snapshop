import type { AnnouncedForm } from "./AdminNotice";

/** Puts one item on or off sale. The caller runs the action, so it can hold back its other decisions meanwhile. */
export function SaleSwitch({
  itemId,
  onSale,
  disabled,
  form,
}: {
  itemId: number;
  onSale: boolean;
  disabled: boolean;
  form: AnnouncedForm;
}) {
  return (
    <form {...form} className="flex">
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="onSale" value={String(!onSale)} />
      <button
        role="switch"
        aria-checked={onSale}
        aria-label="เปิดขาย"
        title={onSale ? "กดเพื่อเลิกขาย" : "กดเพื่อกลับมาขาย"}
        disabled={disabled}
        className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors disabled:cursor-default disabled:opacity-50 ${
          onSale ? "bg-emerald-500" : "bg-slate-600 light:bg-slate-300"
        }`}
      >
        <span className={`size-3.5 rounded-full bg-white transition-transform ${onSale ? "translate-x-4.5" : "translate-x-1"}`} />
      </button>
    </form>
  );
}
