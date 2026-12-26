import type { RuleGroupItem, RuleGroupReview, RuleNameGroup } from "@/types/api";

/** A group of the user site as confirming leaves it; no items = the site does not show it. */
export interface SiteGroup {
  code: string;
  name: string;
  count: number;
  min: number | null;
  max: number | null;
}

export interface RuleGroupOutcome {
  /** The name groups that join the rule group now. */
  joining: RuleNameGroup[];
  site: SiteGroup[];
  /** Items that pass review but stay off the site until the feed gives a price. */
  waitingForPrice: number;
  /** Two or more name groups end up as one, which cannot be undone. */
  asksAgain: boolean;
  button: string;
}

/** Whether confirming the rule group passes this item. */
export const waits = (item: RuleGroupItem) => item.inRule && item.status === "REVIEW";
const showsAfter = (item: RuleGroupItem) => item.status === "OK" || (waits(item) && item.price !== null);

function siteGroup(code: string, name: string, items: RuleGroupItem[]): SiteGroup {
  const prices = items.filter(showsAfter).flatMap((item) => item.price ?? []);
  const known = prices.length > 0;
  return { code, name, count: prices.length, min: known ? Math.min(...prices) : null, max: known ? Math.max(...prices) : null };
}

/**
 * What confirming a rule group does, as the admin has set it now.
 *
 * @param keptApart codes of the name groups the admin does not want to merge
 */
export function ruleGroupOutcome(group: RuleGroupReview, keptApart: ReadonlySet<string>): RuleGroupOutcome {
  const { nameGroups } = group;
  const joining = nameGroups.filter((g) => g.mergedIntoCode === null && !keptApart.has(g.code));
  const shownAs = (g: RuleNameGroup) => g.mergedIntoCode ?? (keptApart.has(g.code) ? g.code : group.code);
  const together = nameGroups.filter((g) => shownAs(g) === group.code);
  const site = [...new Set(nameGroups.map(shownAs))].map((code) => {
    const name = [group, ...nameGroups].find((g) => g.code === code)?.name ?? `กลุ่ม ${code}`;
    return siteGroup(code, name, nameGroups.filter((g) => shownAs(g) === code).flatMap((g) => g.items));
  });
  const passing = nameGroups.flatMap((g) => g.items).filter(waits);
  return {
    joining,
    site,
    waitingForPrice: passing.filter((item) => item.price === null).length,
    asksAgain: joining.length > 0 && together.length > 1,
    button: buttonLabel(nameGroups, joining.length, passing.some(showsAfter)),
  };
}

/** Speaks of merging only when there is a choice of what to merge. */
function buttonLabel(nameGroups: RuleNameGroup[], joining: number, reachesSite: boolean): string {
  const choosesMerges = nameGroups.length > 1 && nameGroups.some((g) => g.mergedIntoCode === null);
  if (!choosesMerges) {
    return reachesSite ? "ยืนยันให้ขึ้นเว็บ" : "ยืนยัน (รอราคา)";
  }
  return joining > 0 ? `รวม ${joining} กลุ่ม` : "ยืนยัน ไม่รวมกลุ่ม";
}
