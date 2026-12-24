import { SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { mutedText, panel } from "./productLook";

export const headingCell = "whitespace-nowrap px-4 py-3 text-center font-semibold";

/** The frame of an admin list. On a narrow screen the table scrolls sideways in its own frame. */
export function AdminTable({ headings, children }: { headings: ReactNode; children: ReactNode }) {
  return (
    <div className={`overflow-hidden ${panel}`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr
              className={`border-b border-slate-800 bg-slate-800/50 text-[11px] light:border-slate-200 light:bg-slate-50 ${mutedText}`}
            >
              {headings}
            </tr>
          </thead>
          {children}
        </table>
      </div>
    </div>
  );
}

export function EmptyList({ text }: { text: string }) {
  return (
    <div className={`p-10 text-center ${panel}`}>
      <SearchX className={`mx-auto mb-2 size-7 ${mutedText}`} aria-hidden="true" />
      <p className={`text-sm ${mutedText}`}>{text}</p>
    </div>
  );
}
