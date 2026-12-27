"use client";

import { useState } from "react";
import { confirmRuleGroupAction, moveAction, saleAction } from "@/app/admin/actions";
import { RULE_GROUP_STATUS_LABEL } from "@/lib/format";
import { ruleGroupStatus } from "@/lib/ruleGroupFilters";
import { mergesByDefault, ruleGroupOutcome } from "@/lib/ruleGroupOutcome";
import type { RuleGroupReview } from "@/types/api";
import { itemSubject, useAnnouncedAction } from "./AdminNotice";
import { mutedText, panel, pill, RULE_GROUP_STATUS_LOOK, TONE } from "./productLook";
import { GroupCode, itemsAndPrices, NameGroupBlock } from "./RuleGroupItems";
import { RuleGroupConfirm } from "./RuleGroupConfirm";
import { ShownNameChoice } from "./ShownNameChoice";
import { SimilarGroups } from "./SimilarGroups";

/**
 * One rule group (กลุ่มตามกฎ) with everything the admin needs to decide on it: the name groups (กลุ่มตามชื่อ) its items
 * sit in, similar groups already on the site, and what the site shows after confirming. Confirming passes every item
 * of the rule group, and merges the chosen name groups into it whole.
 */
export function RuleGroupReviewCard({ group }: { group: RuleGroupReview }) {
  /** What the admin chose, by name group: whether it merges. */
  const [chosen, setChosen] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [confirmForm, confirming] = useAnnouncedAction(confirmRuleGroupAction, () => group.name);
  const [moveForm, moving] = useAnnouncedAction(moveAction, itemSubject);
  const [saleForm, settingSale] = useAnnouncedAction(saleAction, itemSubject);
  // One decision at a time: while any runs, none of the others can be made.
  const busy = confirming || moving || settingSale;

  const { nameGroups, pendingCount } = group;
  const status = ruleGroupStatus(group);
  const onlyGroup = nameGroups.length === 1 ? nameGroups[0] : null;
  const setMerged = (code: string, merged: boolean) => setChosen(new Map(chosen).set(code, merged));
  const keptApart = new Set(nameGroups.filter((g) => !(chosen.get(g.code) ?? mergesByDefault(group, g))).map((g) => g.code));

  return (
    <article className={`space-y-4 p-4 ${panel}`}>
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <GroupCode code={group.code} />
            <span className={`${pill} ${TONE[RULE_GROUP_STATUS_LOOK[status].tone]}`}>
              {RULE_GROUP_STATUS_LABEL[status]}
              {pendingCount > 0 ? ` ${pendingCount} รายการ` : null}
            </span>
          </div>
          <h2 className="font-semibold leading-snug">{group.name}</h2>
        </div>
        <p className={`text-xs ${mutedText}`}>
          กลุ่มตามชื่อ {nameGroups.length} กลุ่ม · {itemsAndPrices(nameGroups.flatMap((g) => g.items))}
        </p>
      </header>
      <div className="space-y-2">
        {nameGroups.map((nameGroup) => (
          <NameGroupBlock
            key={nameGroup.code}
            ruleCode={group.code}
            nameGroup={nameGroup}
            merge={onlyGroup ? null : { chosen: !keptApart.has(nameGroup.code), choose: (merged) => setMerged(nameGroup.code, merged) }}
            busy={busy}
            saleForm={saleForm}
          />
        ))}
      </div>
      <SimilarGroups group={group} busy={busy} moveForm={moveForm} />
      {onlyGroup && onlyGroup.mergedIntoCode === null ? (
        <ShownNameChoice
          ruleGroup={group}
          nameGroup={onlyGroup}
          byRule={!keptApart.has(onlyGroup.code)}
          choose={(byRule) => setMerged(onlyGroup.code, byRule)}
          disabled={busy}
        />
      ) : null}
      <RuleGroupConfirm group={group} outcome={ruleGroupOutcome(group, keptApart)} busy={busy} confirming={confirming} form={confirmForm} />
    </article>
  );
}
