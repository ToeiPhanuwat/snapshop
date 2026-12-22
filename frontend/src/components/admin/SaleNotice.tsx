"use client";

import { X } from "lucide-react";
import { createContext, use, useState } from "react";
import type { ActionState } from "@/app/admin/actions";
import { rowIcon } from "./productLook";

type Notice = { itemId: number; state: NonNullable<ActionState> };

const Announce = createContext<(notice: Notice | null) => void>(() => {});

/** Shows what came of a sale switch (null = nothing any more). */
export const useSaleNotice = () => use(Announce);

const look = ({ ok, warning }: Notice["state"]) => {
  if (!ok) return "border-rose-500 text-rose-300 light:text-rose-700";
  return warning ? "border-amber-500 text-amber-300 light:text-amber-700" : "border-emerald-500 text-emerald-300 light:text-emerald-700";
};

/**
 * What came of the last sale switch, over the page rather than in the item's row: in a list filtered by status the row
 * leaves as soon as the switch has worked. It stays until the admin closes it or uses a switch again.
 */
export function SaleNoticeProvider({ children }: { children: React.ReactNode }) {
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
              สินค้า {notice.itemId}: {notice.state.message}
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
