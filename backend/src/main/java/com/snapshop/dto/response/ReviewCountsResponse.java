package com.snapshop.dto.response;

/**
 * How much waits on the two review pages.
 *
 * @param items               items whose own group has to be checked (REVIEW กลุ่มสินค้า)
 * @param ruleGroups          rule groups with items waiting (REVIEW กลุ่มตามกฎ)
 * @param ruleGroupItems      the items waiting in them
 * @param mergeableRuleGroups rule groups where nothing waits, but whose name groups can be merged
 */
public record ReviewCountsResponse(long items, int ruleGroups, long ruleGroupItems, int mergeableRuleGroups) {
}
