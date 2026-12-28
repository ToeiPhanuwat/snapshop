import { Check, CircleCheck, CircleX, ImageIcon, Pencil, type LucideIcon } from "lucide-react";
import { rivalsTogether, type PictureGroup, type QueueRow } from "@/lib/imageQueue";
import { FilterCardFace, filterCardFrame } from "./FilterCard";
import type { TONE } from "./productLook";

/** The groups that can be shown alone; pictures still being checked are only in "all". */
export type ShownGroup = Exclude<PictureGroup, "checking"> | "all";

/** `fillsLater`: nothing can be in it before an import, so a narrow screen leaves it out while it is empty. */
const CARDS: { group: ShownGroup; label: string; tone: keyof typeof TONE; icon: LucideIcon; fillsLater?: boolean }[] = [
  { group: "all", label: "ทั้งหมด", tone: "orange", icon: ImageIcon },
  { group: "ready", label: "พร้อมนำเข้า", tone: "emerald", icon: Check },
  { group: "fix", label: "ต้องแก้", tone: "amber", icon: Pencil },
  { group: "done", label: "นำเข้าแล้ว", tone: "sky", icon: CircleCheck, fillsLater: true },
  { group: "failed", label: "ไม่สำเร็จ", tone: "rose", icon: CircleX, fillsLater: true },
];

export function inGroup(rows: QueueRow[], group: ShownGroup): QueueRow[] {
  if (group === "all") {
    return rows;
  }
  const found = rows.filter((row) => row.group === group);
  return group === "fix" ? rivalsTogether(found) : found;
}

/** How many pictures are in each group; pressing one shows only those. */
export function ImageGroupCards({ rows, chosen, onChoose }: { rows: QueueRow[]; chosen: ShownGroup; onChoose: (group: ShownGroup) => void }) {
  return (
    <div role="group" aria-label="กรองตามสถานะ" className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3">
      {CARDS.map(({ group, label, tone, icon, fillsLater }) => {
        const count = inGroup(rows, group).length;
        return (
          <button
            key={group}
            type="button"
            aria-pressed={chosen === group}
            disabled={count === 0}
            onClick={() => onChoose(group)}
            className={`${fillsLater && count === 0 ? "hidden sm:flex" : "flex"} cursor-pointer px-3 py-2 text-left disabled:cursor-default disabled:text-slate-400 sm:p-3 light:disabled:text-slate-500 ${filterCardFrame(chosen === group)}`}
          >
            <FilterCardFace label={label} count={count} tone={count ? tone : "slate"} icon={icon} iconClassName="hidden lg:flex" />
          </button>
        );
      })}
    </div>
  );
}
