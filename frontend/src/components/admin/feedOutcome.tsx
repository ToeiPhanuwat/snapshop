import type { FeedSyncOutcome, FeedSyncRun } from "@/types/api";
import { pill, TONE } from "./productLook";

/** How a load or a check ended. */
export const OUTCOME: Record<FeedSyncOutcome, { label: string; tone: keyof typeof TONE }> = {
  RUNNING: { label: "กำลังทำ", tone: "sky" },
  DONE: { label: "เสร็จ", tone: "emerald" },
  INCOMPLETE: { label: "ไม่ครบ", tone: "amber" },
  RATE_LIMITED: { label: "ถูกจำกัด (429)", tone: "rose" },
  FAILED: { label: "ล้มเหลว", tone: "rose" },
};

export function OutcomePill({ outcome }: { outcome: FeedSyncOutcome }) {
  return <span className={`${pill} ${TONE[OUTCOME[outcome].tone]}`}>{OUTCOME[outcome].label}</span>;
}

/** How many of the items asked for a check found. */
export function FoundOf({ run: { outcome, foundCount, requestedCount } }: { run: FeedSyncRun }) {
  const missed = foundCount < requestedCount;
  return (
    <>
      {outcome === "RUNNING" ? "—" : <span className={missed ? "font-medium text-amber-400 light:text-amber-700" : ""}>{foundCount.toLocaleString("th-TH")}</span>}{" "}
      / {requestedCount.toLocaleString("th-TH")}
    </>
  );
}
