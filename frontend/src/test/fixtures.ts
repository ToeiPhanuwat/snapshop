// Sample backend data for component tests: each builder returns a valid value and takes the fields a test cares about.
import type {
  AdminProduct,
  AdminProductStatus,
  AdminProductType,
  Category,
  FeedState,
  FeedSyncRun,
  ImportPreview,
  ImportResult,
  MissingImages,
  Product,
  ProductImageTarget,
  RuleGroupReview,
  SimilarGroup,
} from "@/types/api";

/** Two brands under beauty, one product line under gadgets and a category that is still empty. */
export const CATEGORIES: Category[] = [
  {
    code: "BEAUTY",
    name: "สกินแคร์และความงาม",
    keywords: [
      { code: "DRPONG", name: "Dr. PONG" },
      { code: "EUCERIN", name: "Eucerin" },
    ],
  },
  { code: "GADGET", name: "แก็ดเจ็ตและไอที", keywords: [{ code: "IPHONE", name: "iPhone" }] },
  { code: "HOME", name: "ของใช้ในบ้าน", keywords: [] },
];

export const MISSING_IMAGES: MissingImages[] = [
  { code: "DRPONG", name: "Dr. PONG", totalCount: 1245, missingItemIds: ["41980403989", "54019453575"] },
  { code: "EUCERIN", name: "Eucerin", totalCount: 3, missingItemIds: ["55"] },
];

export function feedRun(fields: Partial<FeedSyncRun> = {}): FeedSyncRun {
  return {
    runId: 1,
    importBatchId: 1,
    startedAt: "2026-11-17T03:00:00Z",
    finishedAt: "2026-11-17T03:05:00Z",
    requestedCount: 10,
    foundCount: 8,
    outcome: "DONE",
    message: null,
    ...fields,
  };
}

/** No file, nothing running and nothing refused; a test sets what it is about. */
export function feedState(fields: Partial<FeedState> = {}): FeedState {
  return {
    file: null,
    retryAt: null,
    running: null,
    waitingCount: 0,
    checkableCount: 0,
    loadRefusal: null,
    checkRefusal: null,
    deleteRefusal: null,
    lastLoad: null,
    checks: [],
    ...fields,
  };
}

export function importResult(fields: Partial<ImportResult> = {}): ImportResult {
  return {
    batchId: 1,
    categoryCode: "DRPONG",
    sourceFiles: "drpong.csv",
    rowCount: 192,
    insertedCount: 12,
    priceChangedCount: 3,
    unchangedCount: 170,
    notInLatestCount: 7,
    newTypeCount: 2,
    importedAt: "2026-11-17T03:00:00Z",
    ...fields,
  };
}

export function adminProduct(fields: Partial<AdminProduct> = {}): AdminProduct {
  return {
    productId: 1,
    itemId: 1001,
    displayName: "Dr.PONG Sunscreen 30ml",
    shopName: "drpong official",
    shopType: "MALL",
    price: 399,
    status: "OK",
    productTypeCode: "PT000001",
    typeName: "Sunscreen 30ml",
    onUserSite: true,
    lastSeenAt: "2026-11-17T03:00:00Z",
    link: "https://shopee.co.th/product/1/1001",
    imageUrl: null,
    ...fields,
  };
}

export function statusCounts(fields: Partial<Record<AdminProductStatus, number>> = {}): Record<AdminProductStatus, number> {
  return { OK: 0, NOT_IN_LATEST: 0, TEST: 0, OUT_OF_STOCK: 0, REVIEW: 0, PRICE_PENDING: 0, DISCONTINUED: 0, ...fields };
}

export function adminType(fields: Partial<AdminProductType> = {}): AdminProductType {
  return {
    code: "PT000001",
    name: "Dr.PONG Sunscreen",
    kind: "NAME",
    mergedIntoCode: null,
    activeCount: 3,
    visibleCount: 2,
    status: "ON_SITE",
    createdAt: "2026-12-01T03:00:00Z",
    ...fields,
  };
}

export function offer(fields: Partial<Product> = {}): Product {
  return {
    itemId: 1001,
    displayName: "Dr.PONG Sunscreen 30ml",
    namePrefix: "Dr.PONG ",
    nameCore: "Sunscreen 30ml",
    shopName: "drpong official",
    shopType: "MALL",
    price: 399,
    soldText: null,
    link: "https://shopee.co.th/product/1/1001",
    productTypeCode: "PT000001",
    typeName: "Sunscreen 30ml",
    imageUrl: null,
    soldCount: null,
    listPrice: null,
    stock: null,
    itemRating: null,
    shopRating: null,
    ...fields,
  };
}

export function importPreview(fields: Partial<ImportPreview> = {}): ImportPreview {
  return {
    fileName: "drpong.csv",
    rowCount: 0,
    insertedCount: 0,
    priceChangedCount: 0,
    unchangedCount: 0,
    notInLatestCount: 0,
    newTypeCount: 0,
    newTypes: [],
    priceChanges: [],
    toHide: [],
    toReview: [],
    feedItemCount: 0,
    newRuleTypes: [],
    ruleReviewCount: 0,
    autoPassedCount: 0,
    skipped: [],
    ...fields,
  };
}

/** Rule group R003 over two name groups: PT000011 holds a rule item and another item, PT000012 one rule item. */
export function ruleGroup(fields: Partial<RuleGroupReview> = {}): RuleGroupReview {
  return {
    code: "PT000003",
    name: "Calmmea B5 Aqua Gel",
    pendingCount: 2,
    nameGroups: [
      {
        code: "PT000011",
        name: "Aqua Gel 10 g",
        mergedIntoCode: null,
        items: [
          { itemId: 11, displayName: "Dr.PONG Aqua Gel 10 g", shopName: "Shop A", price: 100, status: "REVIEW", inRule: true, imageUrl: null, link: "https://s.shopee.co.th/a11" },
          { itemId: 15, displayName: "Dr.PONG Aqua Gel 10 g", shopName: "Shop B", price: 110, status: "OK", inRule: false, imageUrl: null, link: "https://shopee.co.th/product/77/15" },
        ],
      },
      {
        code: "PT000012",
        name: "Aqua Gel x6",
        mergedIntoCode: null,
        items: [
          { itemId: 13, displayName: "(x6) Dr.PONG Aqua Gel", shopName: "Shop C", price: null, status: "REVIEW", inRule: true, imageUrl: null, link: "https://s.shopee.co.th/a13" },
        ],
      },
    ],
    alreadyMerged: [],
    otherRuleGroups: [],
    similarGroups: [],
    ...fields,
  };
}

export function similarGroup(fields: Partial<SimilarGroup> = {}): SimilarGroup {
  return {
    code: "PT000021",
    name: "Aqua Gel 30 g",
    mergedIntoCode: null,
    visibleCount: 3,
    minPrice: 150,
    maxPrice: 190,
    imageUrl: null,
    ...fields,
  };
}

/** A promise the test settles itself, to look at the page while a Server Action is still running. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

export function imageTarget(fields: Partial<ProductImageTarget> = {}): ProductImageTarget {
  return {
    itemId: 23456789012,
    displayName: "Dr.PONG Serum 15ml",
    shopName: "Shop A",
    typeName: "Dr.PONG Serum",
    feedImageUrl: null,
    uploadedImageUrl: null,
    ...fields,
  };
}

/** What a drag of these files carries; jsdom has no DataTransfer of its own. */
export function dragOf(...files: File[]) {
  return { types: ["Files"], items: files.map(() => ({ kind: "file" })), files, dropEffect: "none" };
}
