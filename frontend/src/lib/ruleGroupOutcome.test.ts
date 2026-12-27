// @vitest-environment node
import { describe, expect, test } from "vitest";
import { ruleGroup } from "@/test/fixtures";
import type { OffCardGroup, RuleGroupReview, RuleNameGroup } from "@/types/api";
import { mergesByDefault, ruleGroupOutcome } from "./ruleGroupOutcome";

/** Name groups PT000011 (item 11 waits at 100, item 15 is on the site at 110) and PT000012 (item 13 waits, no price). */
const two = () => ruleGroup();
const single = (nameGroup: Partial<RuleNameGroup> = {}): RuleGroupReview => ruleGroup({ nameGroups: [{ ...two().nameGroups[0], ...nameGroup }] });
const mergedBefore = (fields: Partial<OffCardGroup> = {}): OffCardGroup => ({
  code: "PT000013",
  name: "Aqua Gel 80 g",
  visibleCount: 3,
  minPrice: 90,
  maxPrice: 105,
  ...fields,
});
const otherRuleGroup = (fields: Partial<OffCardGroup> = {}): OffCardGroup => ({
  code: "PT000009",
  name: "Aqua Gel all sizes",
  visibleCount: 8,
  minPrice: 90,
  maxPrice: 250,
  ...fields,
});
const outcome = (group: RuleGroupReview, ...keptApart: string[]) => ruleGroupOutcome(group, new Set(keptApart));

describe("what the user site shows after confirming", () => {
  test("merged name groups show together under the rule group's name", () => {
    expect(outcome(two()).site).toEqual([{ code: "PT000003", name: "Calmmea B5 Aqua Gel", count: 2, min: 100, max: 110 }]);
  });

  test("a name group kept apart shows under its own name, and not at all while none of its items has a price", () => {
    expect(outcome(two(), "PT000012").site).toEqual([
      { code: "PT000003", name: "Calmmea B5 Aqua Gel", count: 2, min: 100, max: 110 },
      { code: "PT000012", name: "Aqua Gel x6", count: 0, min: null, max: null },
    ]);
    expect(outcome(two(), "PT000011", "PT000012").site.map((g) => g.name)).toEqual(["Aqua Gel 10 g", "Aqua Gel x6"]);
  });

  test("a name group merged before stays where it went, whatever is chosen now", () => {
    const group = { ...two(), otherRuleGroups: [otherRuleGroup()] };
    group.nameGroups[0].mergedIntoCode = "PT000009";
    group.nameGroups[1].mergedIntoCode = "PT000003";
    expect(outcome(group, "PT000011", "PT000012").site).toEqual([
      { code: "PT000009", name: "Aqua Gel all sizes", count: 10, min: 90, max: 250 },
      { code: "PT000003", name: "Calmmea B5 Aqua Gel", count: 0, min: null, max: null },
    ]);
  });

  test("another rule group shows only what the card lists while it has nothing else on the site", () => {
    const nothingElse = otherRuleGroup({ visibleCount: 0, minPrice: null, maxPrice: null });
    const group = { ...single({ mergedIntoCode: "PT000009" }), otherRuleGroups: [nothingElse] };
    expect(outcome(group).site).toEqual([{ code: "PT000009", name: "Aqua Gel all sizes", count: 2, min: 100, max: 110 }]);
  });

  test("each other rule group is counted on its own", () => {
    const group = { ...two(), otherRuleGroups: [otherRuleGroup(), otherRuleGroup({ code: "PT000010", name: "Packs", visibleCount: 1, minPrice: 700, maxPrice: 700 })] };
    group.nameGroups[0].mergedIntoCode = "PT000009";
    group.nameGroups[1].mergedIntoCode = "PT000010";
    expect(outcome(group).site).toEqual([
      { code: "PT000009", name: "Aqua Gel all sizes", count: 10, min: 90, max: 250 },
      { code: "PT000010", name: "Packs", count: 1, min: 700, max: 700 },
    ]);
  });

  test("a name group merged before that holds none of the rule group's items any more still shows under its name", () => {
    const group = { ...two(), alreadyMerged: [mergedBefore(), mergedBefore({ code: "PT000014", visibleCount: 1, minPrice: 400, maxPrice: 400 })] };
    const together = { code: "PT000003", name: "Calmmea B5 Aqua Gel" };
    expect(outcome(group).site).toEqual([{ ...together, count: 6, min: 90, max: 400 }]);
    expect(outcome(group, "PT000011", "PT000012").site).toEqual([
      { code: "PT000011", name: "Aqua Gel 10 g", count: 2, min: 100, max: 110 },
      { code: "PT000012", name: "Aqua Gel x6", count: 0, min: null, max: null },
      { ...together, count: 4, min: 90, max: 400 },
    ]);
  });

  test("a name group merged before without anything on the site adds nothing", () => {
    const group = { ...two(), alreadyMerged: [mergedBefore({ visibleCount: 0, minPrice: null, maxPrice: null })] };
    expect(outcome(group).site).toEqual(outcome(two()).site);
    expect(outcome(group, "PT000011", "PT000012").site).toEqual(outcome(two(), "PT000011", "PT000012").site);
  });

  test("confirming passes only the rule group's own items; the others stay as they are", () => {
    const group = two();
    const [waiting, onSite] = group.nameGroups[0].items;
    group.nameGroups[0].items = [
      { ...waiting, inRule: false },
      { ...onSite, status: "OUT_OF_STOCK", inRule: true },
    ];
    expect(outcome(group)).toMatchObject({ site: [{ count: 0 }], waitingForPrice: 1 });
  });

  test("counts the items that pass but still wait for a price", () => {
    expect(outcome(two()).waitingForPrice).toBe(1);
    expect(outcome(single()).waitingForPrice).toBe(0);
  });
});

describe("the name groups that join the rule group", () => {
  const joining = (group: RuleGroupReview, ...keptApart: string[]) => outcome(group, ...keptApart).joining.map((g) => g.code);

  test("are all that were not merged before and are not kept apart", () => {
    expect(joining(two())).toEqual(["PT000011", "PT000012"]);
    expect(joining(two(), "PT000011")).toEqual(["PT000012"]);
    const merged = two();
    merged.nameGroups[0].mergedIntoCode = "PT000003";
    expect(joining(merged)).toEqual(["PT000012"]);
  });
});

describe("asking again", () => {
  test("is for two name groups that end up together, as that cannot be undone", () => {
    expect(outcome(two()).asksAgain).toBe(true);
    expect(outcome(two(), "PT000011").asksAgain).toBe(false);
    expect(outcome(single()).asksAgain).toBe(false);
  });

  test("counts a name group merged into this rule group before, not one merged into another", () => {
    const group = two();
    group.nameGroups[0].mergedIntoCode = "PT000003";
    expect(outcome(group).asksAgain).toBe(true);
    expect(outcome(group, "PT000012").asksAgain).toBe(false);
    group.nameGroups[0].mergedIntoCode = "PT000009";
    expect(outcome(group).asksAgain).toBe(false);
  });

  test("counts a name group merged before that holds none of the rule group's items any more", () => {
    const group = { ...single(), alreadyMerged: [mergedBefore()] };
    expect(outcome(group).asksAgain).toBe(true);
    expect(outcome(group, "PT000011").asksAgain).toBe(false);
  });

  test("names what is there already", () => {
    const group = { ...two(), alreadyMerged: [mergedBefore()] };
    group.nameGroups[0].mergedIntoCode = "PT000003";
    expect(outcome(group).mergedBefore.map((g) => g.name)).toEqual(["Aqua Gel 10 g", "Aqua Gel 80 g"]);
    expect(outcome(two()).mergedBefore).toEqual([]);
  });

  test("is not needed when nothing joins now", () => {
    const group = two();
    group.nameGroups.forEach((g) => (g.mergedIntoCode = "PT000003"));
    expect(outcome(group).asksAgain).toBe(false);
  });
});

describe("the button says", () => {
  test("how many name groups it merges", () => {
    expect(outcome(two()).button).toBe("รวม 2 กลุ่ม");
    expect(outcome(two(), "PT000011").button).toBe("รวม 1 กลุ่ม");
    expect(outcome(two(), "PT000011", "PT000012").button).toBe("ยืนยัน ไม่รวมกลุ่ม");
    const oneMerged = two();
    oneMerged.nameGroups[0].mergedIntoCode = "PT000003";
    expect(outcome(oneMerged).button).toBe("รวม 1 กลุ่ม");
  });

  test("with one name group, whether its waiting items reach the site", () => {
    expect(outcome(single()).button).toBe("ยืนยันให้ขึ้นเว็บ");
    expect(outcome(single(), "PT000011").button).toBe("ยืนยันให้ขึ้นเว็บ");
    const [waiting, onSite] = single().nameGroups[0].items;
    expect(outcome(single({ items: [{ ...waiting, price: null }, onSite] })).button).toBe("ยืนยัน (รอราคา)");
  });

  test("the same when every name group was merged before", () => {
    const group = two();
    group.nameGroups.forEach((g) => (g.mergedIntoCode = "PT000003"));
    expect(outcome(group).button).toBe("ยืนยันให้ขึ้นเว็บ");
  });

  test("only that it confirms when nothing waits and nothing is left to merge", () => {
    const group = two();
    group.nameGroups.forEach((g) => (g.mergedIntoCode = "PT000003"));
    group.nameGroups.flatMap((g) => g.items).forEach((item) => (item.status = "OK"));
    expect(outcome(group).button).toBe("ยืนยัน");
  });
});

describe("before the admin chooses", () => {
  const [waiting, onSite] = two().nameGroups[0].items;

  test("several name groups all merge", () => {
    expect(two().nameGroups.map((g) => mergesByDefault(two(), g))).toEqual([true, true]);
  });

  test("the only one takes the rule group's name, unless shoppers already know it by its own", () => {
    const merges = (group: RuleGroupReview) => mergesByDefault(group, group.nameGroups[0]);
    expect(merges(single({ items: [waiting] }))).toBe(true);
    expect(merges(single({ items: [waiting, { ...onSite, status: "OUT_OF_STOCK" }] }))).toBe(true);
    expect(merges(single({ items: [waiting, onSite] }))).toBe(false);
  });
});
