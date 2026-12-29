"use client";

import { Check } from "lucide-react";
import { useActionState, useState } from "react";
import { moveAction, resolveAction, saleAction } from "@/app/admin/actions";
import type { AdminProduct } from "@/types/api";
import { ActionMessage } from "./ActionMessage";
import { itemSubject, useAnnouncedAction } from "./AdminNotice";
import { inputBox, mutedText, pill, primaryButton } from "./productLook";

/** What an admin can decide about one item: it passed review, it moves to another group, it is on or off sale. */
export function useItemDecisions({ itemId, status }: Pick<AdminProduct, "itemId" | "status">) {
  const [resolveState, resolve, resolving] = useActionState(resolveAction, null);
  const [moveState, move, moving] = useActionState(moveAction, null);
  const [saleForm, settingSale] = useAnnouncedAction(saleAction, itemSubject);
  const [moveOpen, setMoveOpen] = useState(false);
  const onSale = status !== "DISCONTINUED";
  return {
    itemId,
    onSale,
    waitsForReview: status === "REVIEW",
    /** One decision at a time: while any runs, none of the others can be made. */
    busy: resolving || moving || settingSale,
    resolve,
    resolveState,
    move,
    moveState,
    /** Only an item on sale can be moved. */
    moveOpen: moveOpen && onSale,
    toggleMove: () => setMoveOpen(!moveOpen),
    saleForm,
  };
}

export type ItemDecisions = ReturnType<typeof useItemDecisions>;

function ItemIdField({ itemId }: { itemId: number }) {
  return <input type="hidden" name="itemId" value={itemId} />;
}

/** Nothing unless the item waits for review. */
export function PassReview({ decisions: { itemId, waitsForReview, busy, resolve } }: { decisions: ItemDecisions }) {
  if (!waitsForReview) {
    return null;
  }
  return (
    <form action={resolve}>
      <ItemIdField itemId={itemId} />
      <button
        disabled={busy}
        className={`${pill} cursor-pointer border-transparent bg-emerald-600 text-white hover:bg-emerald-700 disabled:cursor-default disabled:opacity-50`}
      >
        <Check className="size-3" aria-hidden="true" />
        ตรวจแล้ว
      </button>
    </form>
  );
}

/** Whether {@link DecisionDetails} has anything to show. */
export function hasDetails({ moveOpen, resolveState, moveState }: ItemDecisions): boolean {
  return moveOpen || resolveState !== null || moveState !== null;
}

/** The group to move the item to, while that is open, and what came of the review and the move. */
export function DecisionDetails({ decisions: { itemId, busy, move, moveOpen, moveState, resolveState } }: { decisions: ItemDecisions }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {moveOpen ? <MoveForm itemId={itemId} busy={busy} action={move} /> : null}
      <ActionMessage state={resolveState} themed />
      <ActionMessage state={moveState} themed />
    </div>
  );
}

function MoveForm({ itemId, busy, action }: { itemId: number; busy: boolean; action: (form: FormData) => void }) {
  return (
    <form action={action} className="flex items-center gap-2">
      <ItemIdField itemId={itemId} />
      <span className={`text-xs ${mutedText}`}>ย้ายไปกลุ่ม</span>
      <input name="productTypeCode" placeholder="PT000001" aria-label="ย้ายไปกลุ่ม" className={`h-8 w-28 ${inputBox}`} />
      <button disabled={busy} className={`h-8 rounded-lg px-3 text-xs ${primaryButton}`}>
        ย้าย
      </button>
    </form>
  );
}
