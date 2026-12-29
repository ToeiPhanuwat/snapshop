package com.snapshop.repository;

/** Items with the same key are the same product to a buyer, so they can share a picture. {@code ruleTypeId} may be null. */
public record ImageGroupKey(long typeId, Long ruleTypeId) {
}
