// MOCK DATA. The database has one category so far (DRPONG, a search keyword, not a shopper's category), so the
// home page's categories are made up here until real ones exist: see docs/DATA-FLOW.md. Every real product is
// shown under the first one. Replace this file before the site opens to the public.

export const MOCK_CATEGORIES = ["สกินแคร์และความงาม", "แก็ดเจ็ตและไอที", "ของใช้ในบ้าน", "อาหารและเครื่องดื่ม"] as const;

export const PRODUCT_CATEGORY: string = MOCK_CATEGORIES[0];

/** Searching for exactly one of these asks for the whole category, not for names containing the word. */
export const PRODUCT_CATEGORY_NAMES: readonly string[] = [PRODUCT_CATEGORY, "สกินแคร์", "ความงาม"];
