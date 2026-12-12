package com.snapshop.dto.request;

/** Order of the product types on the user site; the price orders go by each type's lowest price. */
public enum TypeSort {
	/** Types with the most offers first, then by name. */
	RECOMMENDED,
	PRICE_ASC,
	PRICE_DESC
}
