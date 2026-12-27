import type { LucideIcon } from "lucide-react";
import { mutedText, TONE } from "./productLook";

const EDGE = { amber: "border-amber-500", rose: "border-rose-500", orange: "border-orange-500" };

/** Covers the page while something is dragged over it and says what dropping it would do. */
export function DropOverlay({ tone, icon: Icon, title, text }: { tone: keyof typeof EDGE; icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 m-0 bg-slate-950/80 p-4 light:bg-white/85">
      <div className={`flex h-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed text-center ${EDGE[tone]}`}>
        <span className={`flex size-16 items-center justify-center rounded-2xl border ${TONE[tone]}`}>
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <p className="text-xl font-semibold">{title}</p>
        <p className={`px-4 text-sm ${mutedText}`}>{text}</p>
      </div>
    </div>
  );
}
