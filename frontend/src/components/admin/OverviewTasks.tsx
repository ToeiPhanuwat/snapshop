import { ChevronRight, CircleAlert, CircleCheck, Eye, History, ImageOff, Images, Layers, LoaderCircle, PackageSearch, Rss, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { Task, TaskKind } from "@/lib/overview";
import { IconTile } from "./IconTile";
import { ImportLink } from "./ImportLink";
import { dividedRows, hoveredRow, mutedText, panel, partHeading, TONE } from "./productLook";

const LOOK: Record<TaskKind, { icon: LucideIcon; tone: keyof typeof TONE }> = {
  FEED: { icon: Rss, tone: "violet" },
  ITEM_REVIEW: { icon: PackageSearch, tone: "amber" },
  RULE_REVIEW: { icon: Eye, tone: "amber" },
  RULE_MERGE: { icon: Layers, tone: "violet" },
  NOT_IN_LATEST: { icon: History, tone: "sky" },
  IMAGE_REVIEW: { icon: Images, tone: "amber" },
  NO_IMAGE: { icon: ImageOff, tone: "rose" },
};

/** The kinds of work there are, how much waits of each, and the way to the page where it is done. */
export function OverviewTasks({ tasks }: { tasks: Task[] }) {
  if (tasks.every((task) => task.state === "DONE")) {
    return (
      <section className={`flex flex-wrap items-center gap-3 p-4 ${panel}`}>
        <IconTile icon={CircleCheck} tone="emerald" />
        <div className="min-w-0 flex-1">
          <h2 className={partHeading}>ทำครบแล้ว</h2>
          <p className={`text-xs ${mutedText}`}>รอบต่อไปเริ่มจากนำเข้าไฟล์ใหม่</p>
        </div>
        <ImportLink />
      </section>
    );
  }
  return (
    <section aria-labelledby="overview-tasks" className={`overflow-hidden ${panel}`}>
      <h2 id="overview-tasks" className={`border-b border-slate-800 px-4 py-3 light:border-slate-100 ${partHeading}`}>
        งานที่ต้องทำ
      </h2>
      <ul className={dividedRows}>
        {tasks.map((task) => (
          <li key={task.kind}>
            <TaskLink task={task} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function TaskLink({ task }: { task: Task }) {
  const { title, state, count, unit, detail, href } = task;
  const done = state === "DONE";
  return (
    <Link href={href} className={`flex items-center gap-3 px-4 py-3 ${hoveredRow}`}>
      <TaskIcon task={task} />
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-medium ${done ? mutedText : ""}`}>{title}</span>
        {done ? null : <span className={`block text-xs ${mutedText}`}>{detail}</span>}
      </span>
      {count > 0 ? (
        <span className="shrink-0 whitespace-nowrap text-right">
          <span className={`text-lg font-bold ${state === "TODO" ? "" : mutedText}`}>{count.toLocaleString("th-TH")}</span>{" "}
          <span className={`text-xs ${mutedText}`}>{unit}</span>
        </span>
      ) : null}
      {done ? <span className={`shrink-0 text-xs ${mutedText}`}>ไม่มีค้าง</span> : null}
      <ChevronRight className={`size-4 shrink-0 ${mutedText}`} aria-hidden="true" />
    </Link>
  );
}

function TaskIcon({ task: { kind, state } }: { task: Task }) {
  const { icon, tone } = LOOK[kind];
  switch (state) {
    case "RUNS":
      return (
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${TONE[tone]}`}>
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        </span>
      );
    case "DONE":
      return <IconTile icon={CircleCheck} tone="emerald" />;
    case "UNKNOWN":
      return <IconTile icon={CircleAlert} tone="rose" />;
    case "WAITS":
      return <IconTile icon={icon} tone="slate" />;
    case "TODO":
      return <IconTile icon={icon} tone={tone} />;
  }
}
