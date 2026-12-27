import type { OffCardGroup, RuleGroupItem, RuleGroupReview, RuleNameGroup } from "@/types/api";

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
  /** The name groups that are in the rule group already. */
  mergedBefore: { code: string; name: string }[];
  site: SiteGroup[];
  /** Items that pass review but stay off the site until the feed gives a price. */
  waitingForPrice: number;
  /** Two or more name groups end up as one, which cannot be undone. */
  asksAgain: boolean;
  button: string;
}

/** Whether confirming the rule group passes this item. */
export const waits = (item: RuleGroupItem) => item.inRule && item.status === "REVIEW";
const onSite = (item: RuleGroupItem) => item.status === "OK";
const showsAfter = (item: RuleGroupItem) => onSite(item) || (waits(item) && item.price !== null);

/**
 * Whether a name group joins the rule group unless the admin decides otherwise. The only one does not when shoppers
 * already see it: what the admin decides there is its name, and changing that cannot be undone.
 */
export function mergesByDefault({ nameGroups }: RuleGroupReview, nameGroup: RuleNameGroup): boolean {
  return nameGroups.length > 1 || !nameGroup.items.some(onSite);
}

/** @param shown what the site shows under this group besides the items */
function siteGroup(code: string, name: string, items: RuleGroupItem[], shown: OffCardGroup[]): SiteGroup {
  const own = items.filter(showsAfter).flatMap((item) => item.price ?? []);
  const prices = [...own, ...shown.flatMap((g) => [g.minPrice, g.maxPrice])].filter((price) => price !== null);
  const known = prices.length > 0;
  return {
    code,
    name,
    count: own.length + shown.reduce((sum, g) => sum + g.visibleCount, 0),
    min: known ? Math.min(...prices) : null,
    max: known ? Math.max(...prices) : null,
  };
}

/**
 * What confirming a rule group does, as the admin has set it now.
 *
 * @param keptApart codes of the name groups the admin does not want to merge
 */
export function ruleGroupOutcome(group: RuleGroupReview, keptApart: ReadonlySet<string>): RuleGroupOutcome {
  const { nameGroups, alreadyMerged, otherRuleGroups } = group;
  const joining = nameGroups.filter((g) => g.mergedIntoCode === null && !keptApart.has(g.code));
  const shownAs = (g: RuleNameGroup) => g.mergedIntoCode ?? (keptApart.has(g.code) ? g.code : group.code);
  const mergedBefore = [...nameGroups.filter((g) => g.mergedIntoCode === group.code), ...alreadyMerged];
  const shownBefore = alreadyMerged.filter((g) => g.visibleCount > 0);
  const siteCodes = new Set([...nameGroups.map(shownAs), ...shownBefore.map(() => group.code)]);
  const site = [...siteCodes].map((code) => {
    const name = [group, ...nameGroups, ...otherRuleGroups].find((g) => g.code === code)?.name ?? code;
    const items = nameGroups.filter((g) => shownAs(g) === code).flatMap((g) => g.items);
    return siteGroup(code, name, items, code === group.code ? shownBefore : otherRuleGroups.filter((g) => g.code === code));
  });
  const passing = nameGroups.flatMap((g) => g.items).filter(waits);
  return {
    joining,
    mergedBefore,
    site,
    waitingForPrice: passing.filter((item) => item.price === null).length,
    asksAgain: joining.length > 0 && joining.length + mergedBefore.length > 1,
    button: buttonLabel(nameGroups, joining.length, passing),
  };
}

/** Speaks of merging only when there is a choice of what to merge. */
function buttonLabel(nameGroups: RuleNameGroup[], joining: number, passing: RuleGroupItem[]): string {
  const choosesMerges = nameGroups.length > 1 && nameGroups.some((g) => g.mergedIntoCode === null);
  if (choosesMerges) {
    return joining > 0 ? `รวม ${joining} กลุ่ม` : "ยืนยัน ไม่รวมกลุ่ม";
  }
  if (passing.length === 0) return "ยืนยัน";
  return passing.some(showsAfter) ? "ยืนยันให้ขึ้นเว็บ" : "ยืนยัน (รอราคา)";
}
