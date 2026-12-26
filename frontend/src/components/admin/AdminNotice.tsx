"use client";

import { X } from "lucide-react";
import { createContext, use, useActionState, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { rowIcon } from "./productLook";

type Notice = { subject: string; state: NonNullable<ActionState> };

const Announce = createContext<(notice: Notice | null) => void>(() => {});

/** What a form needs to run an action whose outcome is announced. */
export type AnnouncedForm = { action: (form: FormData) => void; onSubmit: () => void };

/**
 * An admin action whose outcome shows over the page. Submitting clears the previous outcome.
 *
 * @param subject what the action was about, shown before its message
 * @returns the form's props, and whether the action still runs
 */
export function useAnnouncedAction(
  run: (before: ActionState, form: FormData) => Promise<ActionState>,
  subject: (form: FormData) => string,
): [AnnouncedForm, boolean] {
  const announce = use(Announce);
  const [, action, running] = useActionState(async (before: ActionState, form: FormData) => {
    const state = await run(before, form);
    if (state) announce({ subject: subject(form), state });
    return state;
  }, null);
  return [{ action, onSubmit: () => announce(null) }, running];
}

export const itemSubject = (form: FormData) => `สินค้า ${form.get("itemId")}`;

const look = ({ ok, warning }: Notice["state"]) => {
  if (!ok) return "border-rose-500 text-rose-300 light:text-rose-700";
  return warning ? "border-amber-500 text-amber-300 light:text-amber-700" : "border-emerald-500 text-emerald-300 light:text-emerald-700";
};

/**
 * What came of the last announced action, over the page rather than beside its button: a list loses the row or the
 * card as soon as the action has worked. It stays until the admin closes it or starts another one.
 */
export function AdminNoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  return (
    <Announce value={setNotice}>
      {children}
      <div role="status" className="fixed inset-x-4 bottom-5 z-40 mx-auto max-w-lg empty:hidden">
        {notice ? (
          <div
            className={`flex items-start gap-3 rounded-2xl border bg-slate-900 px-4 py-3 text-sm shadow-xl light:bg-white ${look(notice.state)}`}
          >
            <p className="min-w-0 flex-1">
              {notice.subject}: {notice.state.message}
            </p>
            <button type="button" onClick={() => setNotice(null)} aria-label="ปิดข้อความ" title="ปิดข้อความ" className={rowIcon}>
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </Announce>
  );
}
