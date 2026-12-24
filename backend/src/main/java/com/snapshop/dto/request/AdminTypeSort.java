package com.snapshop.dto.request;

/** Order of the admin's group list; groups with the same number are in the order of their names. */
public enum AdminTypeSort {
	NAME_ASC,
	NAME_DESC,
	/** By the number of items on sale in the group. */
	ACTIVE_ASC,
	ACTIVE_DESC,
	/** By how many of those items are visible. */
	VISIBLE_ASC,
	VISIBLE_DESC
}
