package com.snapshop.enums;

/** Which rule formed a product type. */
public enum TypeKind {

	/** กลุ่มตามชื่อ: same English name. Every item belongs to one. */
	NAME,

	/** กลุ่มตามกฎ: same formula word. An item may belong to one; name groups join it when the admin merges them. */
	RULE

}
