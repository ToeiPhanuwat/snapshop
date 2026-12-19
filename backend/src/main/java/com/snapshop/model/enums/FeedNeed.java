package com.snapshop.model.enums;

/** What an item still waits for from the Shopee feed; an item that waits for nothing has none. */
public enum FeedNeed {
	/** Picture, shop type, stock and ratings. The price came from the import file and stays. */
	EXTRAS,
	/** The extras and the price: the import file only had an abbreviated one. */
	PRICE
}
