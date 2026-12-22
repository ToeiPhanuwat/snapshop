package com.snapshop.enums;

/**
 * What the admin sees as an item's status: the {@link ProductStatus} of the version on sale (same names), or that the
 * admin marked the item discontinued. Only for reading; a stored version keeps its {@code ProductStatus}.
 */
public enum AdminProductStatus {
	OK,
	NOT_IN_LATEST,
	TEST,
	OUT_OF_STOCK,
	REVIEW,
	PRICE_PENDING,
	/** Off sale until an admin puts it back, or an import finds it again. */
	DISCONTINUED
}
