// Sample backend data for component tests: each builder returns a valid value and takes the fields a test cares about.
import type {
  AdminProduct,
  AdminProductDetail,
  AdminProductStatus,
  AdminProductType,
  Category,
  FeedLoad,
  FeedState,
  FeedSyncRun,
  ImageReview,
  ImageReviewItem,
  ImportPreview,
  ImportResult,
  ItemReview,
  MissingImages,
  Product,
  ProductImageTarget,
  ReviewPicture,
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

export function feedLoad(fields: Partial<FeedLoad> = {}): FeedLoad {
  return {
    fileId: 1,
    startedAt: "2026-11-17T02:00:00Z",
    finishedAt: "2026-11-17T02:09:00Z",
    outcome: "DONE",
    sizeBytes: 3.9 * 1024 ** 3,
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

export function adminProductDetail(fields: Partial<AdminProductDetail> = {}): AdminProductDetail {
  return {
    product: adminProduct(),
    sales: { soldText: "10พัน+", commissionRate: 7.5, commissionAmount: 29.93 },
    shop: { shopId: 77, productUrl: "https://shopee.co.th/product/77/1001", affiliateUrl: "https://s.shopee.co.th/a1" },
    groups: {
      keywordName: "Dr. PONG",
      nameGroup: { code: "PT000001", name: "Sunscreen 30ml" },
      ruleGroup: null,
      shownUnder: { code: "PT000001", name: "Sunscreen 30ml" },
    },
    feed: { syncedAt: null, need: null, missedInFileOf: null, listPrice: null, stock: null, itemRating: null, shopRating: null },
    imports: {
      latest: { importedAt: "2026-12-19T14:55:00Z", fileName: "day2.csv" },
      first: { importedAt: "2026-12-08T12:49:00Z", fileName: "day1.csv" },
    },
    priceSince: "2026-12-19T14:55:00Z",
    priceUntil: null,
    priceHistory: [],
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

/** Item 57 waits in the group the system chose, and one other group has a similar name. */
export function itemReview(fields: Partial<ItemReview> = {}): ItemReview {
  return {
    item: {
      itemId: 57,
      displayName: "Dr.PONG Cushion NO.03 30g",
      shopName: "Shop A",
      shopType: "MALL",
      price: 290,
      imageUrl: null,
      link: "https://s.shopee.co.th/a57",
    },
    group: similarGroup({ code: "PT000031", name: "Cushion NO.01 15g", visibleCount: 2, minPrice: 100, maxPrice: 110 }),
    similarGroups: [similarGroup({ code: "PT000033", name: "Cushion NO.03 30g", visibleCount: 1, minPrice: 300, maxPrice: 300 })],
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
    sharedCount: 0,
    ...fields,
  };
}

export function imageReviewItem(itemId: number, fields: Partial<ImageReviewItem> = {}): ImageReviewItem {
  return {
    itemId,
    displayName: "Dr.PONG Cushion NO.01 15g",
    shopName: `Lotus's ${itemId}`,
    price: 199,
    link: `https://s.shopee.co.th/a${itemId}`,
    feedImageUrl: null,
    uploadedImageUrl: null,
    recordedImageUrl: fields.uploadedImageUrl ?? null,
    ...fields,
  };
}

export const reviewPicture = (itemId: number, fields: Partial<ReviewPicture> = {}): ReviewPicture => ({
  itemId,
  version: 1,
  url: `/product-images/${itemId}?v=1`,
  shopName: `Lotus's ${itemId}`,
  sharedCount: 0,
  ...fields,
});

/** A picture was uploaded for item 1; items 2 to 4 have none. */
export function imageReview(fields: Partial<ImageReview> = {}): ImageReview {
  return {
    typeCode: "PT000031",
    typeName: "Cushion NO.01 15g",
    ruleTypeName: "Dr.PONG Cushion",
    pictures: [reviewPicture(1)],
    items: [imageReviewItem(1, { uploadedImageUrl: "/product-images/1?v=1" }), imageReviewItem(2), imageReviewItem(3), imageReviewItem(4)],
    ...fields,
  };
}

/** A folder on the pretended disk, with the files and folders in it. */
export interface SampleFolder {
  name: string;
  content: (File | SampleFolder)[];
  /** The browser cannot read it, as when it was moved away meanwhile. */
  broken?: boolean;
}

export const folderOf = (name: string, ...content: (File | SampleFolder)[]): SampleFolder => ({ name, content });

/** An entry as browsers give it: a folder hands out its content 100 entries at a time, and nothing once it is through. */
function entryOf(thing: File | SampleFolder, parent = ""): FileSystemEntry {
  const fullPath = `${parent}/${thing.name}`;
  const entry =
    thing instanceof File
      ? { isFile: true, isDirectory: false, name: thing.name, fullPath, file: (done: FileCallback) => done(thing) }
      : {
          isFile: false,
          isDirectory: true,
          name: thing.name,
          fullPath,
          createReader() {
            const rest = thing.content.map((inner) => entryOf(inner, fullPath));
            return {
              readEntries(done: FileSystemEntriesCallback, failed: ErrorCallback) {
                if (thing.broken) {
                  failed(new DOMException("gone", "NotFoundError"));
                } else {
                  done(rest.splice(0, 100));
                }
              },
            };
          },
        };
  return entry as unknown as FileSystemEntry;
}

/** What a drag of these files and folders carries; jsdom has no DataTransfer of its own. */
export function dragOf(...things: (File | SampleFolder)[]) {
  // A folder is listed among the files too, as an empty file with the folder's name
  const files = things.map((thing) => (thing instanceof File ? thing : new File([], thing.name)));
  const items = things.map((thing, i) => ({ kind: "file", webkitGetAsEntry: () => entryOf(thing), getAsFile: () => files[i] }));
  return { types: ["Files"], items, files, dropEffect: "none" };
}

/** A file as the folder button gives it: `path` starts with the chosen folder's name. */
export function fileInFolder(path: string, type = "image/jpeg"): File {
  const file = new File(["x"], path.split("/").at(-1)!, { type });
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return file;
}
