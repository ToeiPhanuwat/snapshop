import { getReviewCounts } from "@/lib/api/admin";
import { orNull } from "@/lib/orNull";
import { pill, TONE } from "./productLook";

/** How much waits on a review page, after its menu entry; nothing when nothing waits or it cannot be read. */
export async function MenuCount({ of }: { of: "items" | "ruleGroups" | "imageGroups" }) {
  const counts = await orNull(getReviewCounts());
  return counts?.[of] ? (
    <span className={`ml-auto ${pill} ${TONE.amber}`}>
      <span className="sr-only">รอตรวจ </span>
      {counts[of].toLocaleString("th-TH")}
    </span>
  ) : null;
}
