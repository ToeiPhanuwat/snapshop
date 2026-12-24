package com.snapshop.enums;

/** Whether the user site shows a group, as the admin sees it. Only for reading; it follows from the group's items. */
public enum AdminTypeStatus {
	/** The user site shows the group. */
	ON_SITE,
	/** No visible item is shown under this group; a rule group's items stay under their name groups until merged. */
	HIDDEN,
	/** A name group whose items are shown under the rule group it was merged into. */
	MERGED
}
