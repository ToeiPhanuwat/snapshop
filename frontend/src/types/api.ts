// Types that mirror the backend response DTOs (backend/src/main/java/com/snapshop/dto/response).

export type ShopType = "MALL" | "PREFERRED" | "REGULAR";
export type ProductStatus = "OK" | "NOT_IN_LATEST" | "TEST" | "OUT_OF_STOCK" | "REVIEW" | "PRICE_PENDING";
/** Status in the admin's list: that of the version on sale, or that the admin took the item off sale. */
export type AdminProductStatus = ProductStatus | "DISCONTINUED";
export type ProductSort = "PRICE_ASC" | "PRICE_DESC" | "NAME";
export type TypeSort = "RECOMMENDED" | "PRICE_ASC" | "PRICE_DESC";

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

/** A search keyword items are imported by; shoppers read it as a brand or product line. */
export interface Keyword {
  code: string;
  name: string;
}

/** A shop category with the search keywords under it. */
export interface Category {
  code: string;
  name: string;
  keywords: Keyword[];
}

export interface ProductTypeSummary {
  code: string;
  name: string;
  /** The shop category it is found under. */
  categoryName: string;
  offerCount: number;
  minPrice: number;
  maxPrice: number;
  /** Picture of a Mall offer if one has a picture, else of the cheapest offer that has one; null when none has. */
  image: TypeImage | null;
  /** Where to buy the offer the picture comes from; the cheapest offer when there is no picture. */
  link: string;
}

/** A shop's picture, always shown with the shop it belongs to. */
export interface TypeImage {
  url: string;
  shopName: string;
}

export interface Product {
  itemId: number;
  displayName: string;
  namePrefix: string;
  nameCore: string;
  shopName: string;
  shopType: ShopType;
  price: number;
  soldText: string | null;
  link: string;
  productTypeCode: string;
  typeName: string;
  imageUrl: string | null;
  /** `soldText` as a number; null when the shop shows nothing readable. */
  soldCount: number | null;
  /** The shop's own full price. This and the three below come from the feed and are often null. */
  listPrice: number | null;
  stock: number | null;
  itemRating: number | null;
  shopRating: number | null;
}

/** An item an admin can upload a picture for (the picture's file name is its item id). */
export interface ProductImageTarget {
  itemId: number;
  displayName: string;
  shopName: string;
  typeName: string;
  /** The feed's picture; while there is one, the user site shows it instead of the uploaded one. */
  feedImageUrl: string | null;
  uploadedImageUrl: string | null;
  /** Other items that show the picture uploaded for this one; a new upload leaves them without. */
  sharedCount: number;
}

/** Items of one name group and one rule group: they can all use one uploaded picture. */
export interface ImageReview {
  typeCode: string;
  typeName: string;
  /** null when the items have no rule group. */
  ruleTypeName: string | null;
  /** The uploaded pictures to choose from; never empty. */
  pictures: ReviewPicture[];
  items: ImageReviewItem[];
}

/** An uploaded picture, named by the item it was uploaded for. */
export interface ReviewPicture {
  itemId: number;
  version: number;
  url: string;
  shopName: string;
  /** Other items that show it; they are left without once its owner uses another picture. */
  sharedCount: number;
}

export interface ImageReviewItem {
  itemId: number;
  displayName: string;
  shopName: string;
  price: number | null;
  link: string;
  /** The feed's picture; while there is one, the user site shows it instead of an uploaded one. */
  feedImageUrl: string | null;
  /** The uploaded picture it has, its own or that of another item. */
  uploadedImageUrl: string | null;
  /** The same, also when the file is gone; a confirmation sends it back. */
  recordedImageUrl: string | null;
}

/** Which items of one search keyword have no picture at all, of those that are or can get on the user site. */
export interface MissingImages {
  code: string;
  name: string;
  totalCount: number;
  missingItemIds: string[];
}

export interface ProductTypeDetail extends Omit<ProductTypeSummary, "categoryName"> {
  offers: Product[];
}

export interface AdminProduct {
  productId: number;
  itemId: number;
  displayName: string;
  shopName: string;
  shopType: ShopType;
  price: number | null;
  status: AdminProductStatus;
  productTypeCode: string;
  typeName: string;
  onUserSite: boolean;
  lastSeenAt: string;
  link: string;
  /** The feed's picture, else the one an admin uploaded; null when there is neither. */
  imageUrl: string | null;
}

/** Everything stored about one item. For the admin only: the user site never shows the commission. */
export interface AdminProductDetail {
  product: AdminProduct;
  /** What only an import file says. Every import that finds the item renews it, so it is as of `imports.latest`. */
  sales: {
    soldText: string | null;
    /** In percent. */
    commissionRate: number | null;
    commissionAmount: number | null;
  };
  shop: { shopId: number; productUrl: string; affiliateUrl: string | null };
  groups: {
    keywordName: string;
    nameGroup: GroupName;
    ruleGroup: GroupName | null;
    /** The group the user site shows the item under. */
    shownUnder: GroupName;
  };
  feed: {
    /** When the feed last gave something for this price; null when it has not. */
    syncedAt: string | null;
    /** EXTRAS = picture, shop type, stock and ratings; PRICE = the price too; null = nothing. */
    need: "EXTRAS" | "PRICE" | null;
    /** When the feed file was loaded that did not have what the item waits for; null when none was searched. */
    missedInFileOf: string | null;
    listPrice: number | null;
    stock: number | null;
    itemRating: number | null;
    shopRating: number | null;
  };
  /** The latest and the first import that found the item. */
  imports: { latest: ImportedFile; first: ImportedFile };
  priceSince: string;
  /** When the admin took the item off sale; null while it is on sale. */
  priceUntil: string | null;
  /** Former prices, newest first. */
  priceHistory: { price: number | null; validFrom: string; validTo: string }[];
}

export interface GroupName {
  code: string;
  name: string;
}

export interface ImportedFile {
  importedAt: string;
  fileName: string;
}

/** NAME = กลุ่มตามชื่อ (same English name); RULE = กลุ่มตามกฎ (same formula word). */
export type TypeKind = "NAME" | "RULE";

/** Whether the user site shows a group: MERGED = its items are shown under the rule group it was merged into. */
export type AdminTypeStatus = "ON_SITE" | "HIDDEN" | "MERGED";

/** What the group list can be sorted by: its name, its items on sale, or the visible ones among them. */
export type AdminTypeSortColumn = "NAME" | "ACTIVE" | "VISIBLE";
export type AdminTypeSort = `${AdminTypeSortColumn}_${"ASC" | "DESC"}`;

export interface AdminProductType {
  code: string;
  name: string;
  kind: TypeKind;
  /** The rule group a name group was merged into; null when not merged. */
  mergedIntoCode: string | null;
  activeCount: number;
  visibleCount: number;
  status: AdminTypeStatus;
  createdAt: string;
}

export interface ImportResult {
  batchId: number;
  categoryCode: string;
  sourceFiles: string;
  rowCount: number;
  insertedCount: number;
  priceChangedCount: number;
  unchangedCount: number;
  notInLatestCount: number;
  newTypeCount: number;
  importedAt: string;
}

/** Body of a 4xx answer (Spring ProblemDetail). `errors` is set when an import file is rejected. */
export interface Problem {
  detail?: string;
  errors?: string[];
}

export interface ItemLine {
  itemId: number;
  name: string;
}

/** What importing a file would change; nothing is written yet. */
export interface ImportPreview {
  fileName: string;
  rowCount: number;
  insertedCount: number;
  priceChangedCount: number;
  unchangedCount: number;
  notInLatestCount: number;
  newTypeCount: number;
  newTypes: string[];
  /** Names of the rule groups (กลุ่มตามกฎ) the import would create. */
  newRuleTypes: string[];
  priceChanges: (ItemLine & { oldPrice: number | null; newPrice: number })[];
  toHide: ItemLine[];
  toReview: ItemLine[];
  /** Items that will wait for data from the feed once the import is done. */
  feedItemCount: number;
  /** New items in a rule group that will wait for review. */
  ruleReviewCount: number;
  /** New items in a rule group that pass because their rule and name groups agree. */
  autoPassedCount: number;
  /** Rows left out because another search keyword already holds the item. */
  skipped: (ItemLine & { keywordName: string })[];
}

/** A rule group (กลุ่มตามกฎ) the admin still has to decide on, and the name groups (กลุ่มตามชื่อ) its items sit in. */
export interface RuleGroupReview {
  code: string;
  name: string;
  /** Items of the rule group waiting for review; 0 when its name groups can only be merged. */
  pendingCount: number;
  nameGroups: RuleNameGroup[];
  /** Name groups merged into it before that hold current items, but none of its own. */
  alreadyMerged: OffCardGroup[];
  /** Other rule groups that its name groups were merged into. */
  otherRuleGroups: OffCardGroup[];
  similarGroups: SimilarGroup[];
}

/** What the user site shows of a group besides the items listed here; it may be nothing. */
export interface OffCardGroup {
  code: string;
  name: string;
  visibleCount: number;
  minPrice: number | null;
  maxPrice: number | null;
}

/** A name group and what the user site shows of it; it may be nothing. */
export interface GroupOnSite {
  code: string;
  name: string;
  /** The rule group the user site shows it under; null when it shows under its own name. */
  mergedIntoCode: string | null;
  visibleCount: number;
  minPrice: number | null;
  maxPrice: number | null;
  imageUrl: string | null;
}

/** Another name group that the user site shows and whose name is similar. */
export interface SimilarGroup extends GroupOnSite {
  minPrice: number;
  maxPrice: number;
}

/** A new item whose name group has to be checked, the group the system chose and those it may belong to instead. */
export interface ItemReview {
  item: Pick<AdminProduct, "itemId" | "displayName" | "shopName" | "shopType" | "price" | "imageUrl" | "link">;
  group: GroupOnSite;
  /** All other groups on the site when none has a similar name. The closest name first. */
  similarGroups: SimilarGroup[];
}

/** What an admin confirms on the review page of pictures. */
export interface ImageReviewConfirmation {
  /** The item whose uploaded picture is used, and the version of it the admin saw. */
  pictureItemId: number;
  version: number;
  /** The items that use it from now on, each with the picture it was recorded with when the admin saw it. */
  items: Pick<ImageReviewItem, "itemId" | "recordedImageUrl">[];
}

/** How much waits on the review pages. */
export interface ReviewCounts {
  /** Items whose own group has to be checked. */
  items: number;
  /** Rule groups with items waiting, and how many wait in them. */
  ruleGroups: number;
  ruleGroupItems: number;
  /** Rule groups where nothing waits, but whose name groups can be merged. */
  mergeableRuleGroups: number;
  /** Groups with an uploaded picture and items without one; null when the picture folder cannot be read. */
  imageGroups: number | null;
}

export interface RuleNameGroup {
  code: string;
  name: string;
  /** The rule group this name group was already merged into; null when not merged. */
  mergedIntoCode: string | null;
  items: RuleGroupItem[];
}

export interface RuleGroupItem {
  itemId: number;
  displayName: string;
  shopName: string;
  price: number | null;
  status: ProductStatus;
  /** Whether the item belongs to this rule group. */
  inRule: boolean;
  /** The feed's picture, else the one an admin uploaded; null when there is neither. */
  imageUrl: string | null;
  link: string;
}

export type FeedSyncOutcome = "RUNNING" | "DONE" | "INCOMPLETE" | "RATE_LIMITED" | "FAILED";

export interface FeedSyncRun {
  runId: number;
  importBatchId: number | null;
  startedAt: string;
  finishedAt: string | null;
  requestedCount: number;
  foundCount: number;
  outcome: FeedSyncOutcome;
  message: string | null;
}

/** One request to Shopee for the feed file. */
export interface FeedLoad {
  fileId: number;
  startedAt: string;
  finishedAt: string | null;
  outcome: Exclude<FeedSyncOutcome, "INCOMPLETE">;
  /** null when no whole file came. */
  sizeBytes: number | null;
  message: string | null;
}

/** The stored feed file and what can be done with it. A refusal says why that button is off; null means it is on. */
export interface FeedState {
  file: { loadedAt: string; expiresAt: string; sizeBytes: number } | null;
  /** Shopee asked us not to load again before this time. */
  retryAt: string | null;
  running: "LOAD" | "CHECK" | null;
  waitingCount: number;
  /** The waiting items that were not yet looked up in the stored file. */
  checkableCount: number;
  loadRefusal: string | null;
  checkRefusal: string | null;
  deleteRefusal: string | null;
  lastLoad: FeedLoad | null;
  /** The last few, newest first. */
  checks: FeedSyncRun[];
}
