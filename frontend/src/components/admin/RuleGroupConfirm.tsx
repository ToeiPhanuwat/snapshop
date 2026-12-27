import { Check, Clock, EyeOff, GitMerge, Globe } from "lucide-react";
import { useId, useRef } from "react";
import { formatPriceRange } from "@/lib/format";
import type { RuleGroupOutcome, SiteGroup } from "@/lib/ruleGroupOutcome";
import type { RuleGroupReview } from "@/types/api";
import type { AnnouncedForm } from "./AdminNotice";
import { mutedText, outlineButton, primaryButton } from "./productLook";

const count = (n: number) => `${n.toLocaleString("th-TH")} รายการ`;

/** What the site shows after confirming, and the button that confirms. */
export function RuleGroupConfirm({
  group,
  outcome,
  busy,
  confirming,
  form,
}: {
  group: RuleGroupReview;
  outcome: RuleGroupOutcome;
  busy: boolean;
  confirming: boolean;
  form: AnnouncedForm;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { joining, asksAgain } = outcome;
  const Icon = joining.length > 1 ? GitMerge : Check;
  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 pt-3 sm:flex-row sm:items-end light:border-slate-200">
      <Outcome {...outcome} />
      <form
        action={form.action}
        onSubmit={() => {
          dialog.current?.close();
          form.onSubmit();
        }}
      >
        <input type="hidden" name="code" value={group.code} />
        {joining.map((g) => (
          <input key={g.code} type="hidden" name="merge" value={g.code} />
        ))}
        <button
          type={asksAgain ? "button" : "submit"}
          onClick={asksAgain ? () => dialog.current?.showModal() : undefined}
          disabled={busy}
          className={`flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm sm:w-auto ${primaryButton}`}
        >
          <Icon className="size-4" aria-hidden="true" />
          {confirming ? "กำลังยืนยัน…" : outcome.button}
        </button>
        <MergeDialog ref={dialog} group={group} outcome={outcome} />
      </form>
    </div>
  );
}

function Outcome({ site, waitingForPrice }: RuleGroupOutcome) {
  const headingId = useId();
  return (
    <div className={`min-w-0 flex-1 text-xs ${mutedText}`}>
      <p id={headingId} className="mb-1 font-semibold">
        บนเว็บหลังยืนยัน
      </p>
      <ul aria-labelledby={headingId} className="space-y-1">
        {site.map((g) => (
          <SiteGroupLine key={g.code} group={g} />
        ))}
        {waitingForPrice > 0 ? (
          <li className="flex items-start gap-1.5 text-violet-400 light:text-violet-700">
            <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {count(waitingForPrice)}ยังไม่มีราคา จะขึ้นเว็บเมื่อได้ราคาจากฟีด
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function SiteGroupLine({ group: { name, count: items, min, max } }: { group: SiteGroup }) {
  const Icon = items > 0 ? Globe : EyeOff;
  return (
    <li className="flex items-start gap-1.5">
      <Icon className={`mt-0.5 size-3.5 shrink-0 ${items > 0 ? "text-emerald-400 light:text-emerald-600" : ""}`} aria-hidden="true" />
      <span className="min-w-0">
        <span className="font-medium text-slate-200 light:text-slate-700">{name}</span>{" "}
        {min !== null && max !== null ? `${count(items)} ${formatPriceRange(min, max)}` : "ยังไม่ขึ้นเว็บ"}
      </span>
    </li>
  );
}

/** Asks again before a merge that cannot be undone. Its button submits the form it stands in. */
function MergeDialog({
  ref,
  group,
  outcome: { joining, mergedBefore },
}: {
  ref: React.RefObject<HTMLDialogElement | null>;
  group: RuleGroupReview;
  outcome: RuleGroupOutcome;
}) {
  const headingId = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100 backdrop:bg-black/60 light:border-slate-200 light:bg-white light:text-slate-800"
    >
      <h3 id={headingId} className="font-semibold leading-snug">
        รวม {joining.length} กลุ่มเข้า {group.name}?
      </h3>
      <ul className="mt-3 max-h-60 list-disc space-y-1.5 overflow-y-auto pl-5 text-sm">
        {joining.map((g) => (
          <li key={g.code}>
            {g.name}{" "}
            <span className={`text-xs ${mutedText}`}>
              {g.code} · {count(g.items.length)}
            </span>
          </li>
        ))}
        {mergedBefore.map((g) => (
          <li key={g.code}>
            {g.name} <span className={`text-xs ${mutedText}`}>{g.code} · รวมไว้แล้ว</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-amber-400 light:text-amber-700">
        เว็บจะแสดงสินค้าทั้งหมดนี้เป็นกลุ่มเดียว รวมแล้วยกเลิกไม่ได้
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={() => ref.current?.close()} className={`h-10 px-4 text-sm ${outlineButton}`}>
          กลับไปแก้
        </button>
        <button className={`h-10 rounded-xl px-4 text-sm ${primaryButton}`}>รวมเลย</button>
      </div>
    </dialog>
  );
}
