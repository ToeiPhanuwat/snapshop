package com.snapshop.model;

import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.DeactivationReason;
import com.snapshop.enums.FeedNeed;
import com.snapshop.enums.ProductStatus;
import com.snapshop.enums.ShopType;
import com.snapshop.exception.BusinessRuleException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One price version of an item. Fields describing the listing are fixed once the version is created, except those
 * the feed fills in later (price when the file only had an abbreviated one, shop type, image and the extras) and
 * those every import renews: affiliate link, sales and commission.
 */
@Entity
@Table(name = "marketplace_product")
public class MarketplaceProduct {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "product_id")
	private Long id;

	@Column(name = "item_id", nullable = false, updatable = false)
	private long itemId;

	@Column(name = "shop_id", nullable = false, updatable = false)
	private long shopId;

	@Column(name = "shop_name", nullable = false, updatable = false)
	private String shopName;

	@Enumerated(EnumType.STRING)
	@Column(name = "shop_type", nullable = false)
	private ShopType shopType;

	@Column(name = "name_prefix", nullable = false, updatable = false)
	private String namePrefix;

	@Column(name = "name_core", nullable = false, updatable = false)
	private String nameCore;

	/** Name group (กลุ่มตามชื่อ). */
	@Column(name = "product_type_id", nullable = false)
	private long productTypeId;

	/** Rule group (กลุ่มตามกฎ); null when the item has none. */
	@Column(name = "rule_type_id")
	private Long ruleTypeId;

	@Column(name = "price")
	private BigDecimal price;

	@Column(name = "sold_text")
	private String soldText;

	@Column(name = "commission_rate")
	private BigDecimal commissionRate;

	@Column(name = "commission_amount")
	private BigDecimal commissionAmount;

	@Column(name = "product_url", nullable = false, updatable = false)
	private String productUrl;

	@Column(name = "affiliate_url")
	private String affiliateUrl;

	@Column(name = "image_url")
	private String imageUrl;

	@Column(name = "list_price")
	private BigDecimal listPrice;

	@Column(name = "stock")
	private Integer stock;

	@Column(name = "item_rating")
	private BigDecimal itemRating;

	@Column(name = "shop_rating")
	private BigDecimal shopRating;

	@Column(name = "feed_synced_at")
	private Instant feedSyncedAt;

	/** What this version still waits for from the feed; null when it waits for nothing. */
	@Enumerated(EnumType.STRING)
	@Column(name = "feed_need")
	private FeedNeed feedNeed;

	/** The feed file that was already searched without giving what this version waits for. */
	@Column(name = "feed_missed_file_id")
	private Long feedMissedFileId;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false)
	private ProductStatus status;

	@Enumerated(EnumType.STRING)
	@JdbcTypeCode(SqlTypes.CHAR)
	@Column(name = "active_flag", nullable = false, length = 1)
	private ActiveFlag activeFlag;

	@Column(name = "import_batch_id", nullable = false, updatable = false)
	private long importBatchId;

	@Column(name = "last_seen_batch_id", nullable = false)
	private long lastSeenBatchId;

	@Column(name = "last_seen_at", nullable = false)
	private Instant lastSeenAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "deactivated_at")
	private Instant deactivatedAt;

	@Enumerated(EnumType.STRING)
	@Column(name = "deactivation_reason")
	private DeactivationReason deactivationReason;

	protected MarketplaceProduct() {
	}

	/** A new current version, first seen in import batch {@code batchId}. */
	public MarketplaceProduct(Listing listing, long productTypeId, Long ruleTypeId, ProductStatus status, long batchId,
			Instant now) {
		this.ruleTypeId = ruleTypeId;
		this.itemId = listing.itemId();
		this.shopId = listing.shopId();
		this.shopName = listing.shopName();
		this.shopType = ShopType.REGULAR;
		this.namePrefix = listing.namePrefix();
		this.nameCore = listing.nameCore();
		this.price = listing.price();
		this.soldText = listing.soldText();
		this.commissionRate = listing.commissionRate();
		this.commissionAmount = listing.commissionAmount();
		this.productUrl = listing.productUrl();
		this.affiliateUrl = listing.affiliateUrl();
		this.productTypeId = productTypeId;
		this.status = status;
		this.activeFlag = ActiveFlag.Y;
		this.importBatchId = batchId;
		this.lastSeenBatchId = batchId;
		this.lastSeenAt = now;
		this.createdAt = now;
	}

	/** What the import file says about an item. */
	public record Listing(long itemId, long shopId, String shopName, String namePrefix, String nameCore,
			BigDecimal price, String soldText, BigDecimal commissionRate, BigDecimal commissionAmount,
			String productUrl, String affiliateUrl) {
	}

	/** What the feed says about the shop and the item; a null value means the feed has none and keeps what is stored. */
	public record FeedExtras(ShopType shopType, BigDecimal listPrice, Integer stock, BigDecimal itemRating,
			BigDecimal shopRating, String imageUrl) {
	}

	/** @param hasPrice the feed also had a price; without one, an item that needs it goes on waiting */
	public void applyFeed(FeedExtras extras, boolean hasPrice, Instant now) {
		this.shopType = extras.shopType();
		this.listPrice = extras.listPrice();
		this.stock = extras.stock();
		this.itemRating = extras.itemRating();
		this.shopRating = extras.shopRating();
		if (extras.imageUrl() != null) {
			this.imageUrl = extras.imageUrl();
		}
		this.feedSyncedAt = now;
		if (hasPrice || feedNeed != FeedNeed.PRICE) {
			this.feedNeed = null;
		}
	}

	/**
	 * Takes the picture and shop type of the version this one replaces, so shoppers keep seeing them until the next
	 * feed look-up. The feed's numbers (full price, stock, ratings) are left out: they would be shown as current.
	 */
	public void keepLookOf(MarketplaceProduct replaced) {
		this.imageUrl = replaced.imageUrl;
		this.shopType = replaced.shopType;
	}

	/** The latest import file leaves this for the feed to supply. */
	public void needFeed(FeedNeed need) {
		this.feedNeed = need;
	}

	/** The latest import file has a price in figures, so the feed must not replace it. */
	public void priceGivenByFile() {
		if (feedNeed == FeedNeed.PRICE) {
			this.feedNeed = FeedNeed.EXTRAS;
		}
	}

	/** The whole feed file was searched: if this version still waits, only another file can help. */
	public void missedInFeed(long fileId) {
		if (feedNeed != null) {
			this.feedMissedFileId = fileId;
		}
	}

	/** The file had no usable price; the feed's price makes an item that was waiting for it ready to show. */
	public void fillPriceFromFeed(BigDecimal feedPrice) {
		this.price = feedPrice;
		if (status == ProductStatus.PRICE_PENDING) {
			this.status = ProductStatus.OK;
		}
	}

	/** The next price version of this item: same listing and extras, new price, first seen in {@code batchId}. */
	public MarketplaceProduct nextPriceVersion(BigDecimal newPrice, long batchId, Instant now) {
		MarketplaceProduct next = new MarketplaceProduct();
		next.itemId = itemId;
		next.shopId = shopId;
		next.shopName = shopName;
		next.shopType = shopType;
		next.namePrefix = namePrefix;
		next.nameCore = nameCore;
		next.productTypeId = productTypeId;
		next.ruleTypeId = ruleTypeId;
		next.price = newPrice;
		next.soldText = soldText;
		next.commissionRate = commissionRate;
		next.commissionAmount = commissionAmount;
		next.productUrl = productUrl;
		next.affiliateUrl = affiliateUrl;
		next.imageUrl = imageUrl;
		next.listPrice = listPrice;
		next.stock = stock;
		next.itemRating = itemRating;
		next.shopRating = shopRating;
		next.feedSyncedAt = feedSyncedAt;
		next.status = status;
		next.activeFlag = ActiveFlag.Y;
		next.importBatchId = batchId;
		next.lastSeenBatchId = batchId;
		next.lastSeenAt = now;
		next.createdAt = now;
		return next;
	}

	/**
	 * Found again without a new price. The newest link, sales and commission replace the stored ones; each one the file
	 * does not give stays as it was. Name and shop never follow the file.
	 */
	public void markSeen(Listing latest, ProductStatus newStatus, long batchId, Instant now) {
		this.status = newStatus;
		this.affiliateUrl = latestOr(affiliateUrl, latest.affiliateUrl());
		this.soldText = latestOr(soldText, latest.soldText());
		this.commissionRate = latestOr(commissionRate, latest.commissionRate());
		this.commissionAmount = latestOr(commissionAmount, latest.commissionAmount());
		this.lastSeenBatchId = batchId;
		this.lastSeenAt = now;
	}

	private static <T> T latestOr(T stored, T latest) {
		return latest == null ? stored : latest;
	}

	public void markNotInLatest() {
		this.status = ProductStatus.NOT_IN_LATEST;
	}

	public void deactivate(DeactivationReason reason, Instant now) {
		this.activeFlag = ActiveFlag.N;
		this.deactivationReason = reason;
		this.deactivatedAt = now;
	}

	/**
	 * Back on sale by the admin's choice, with the price and status it had; that choice settles a waiting review. An
	 * import leaves items off sale alone, so whether the latest one found this item is only settled here.
	 */
	public void reactivate(long latestBatchId) {
		this.activeFlag = ActiveFlag.Y;
		this.deactivationReason = null;
		this.deactivatedAt = null;
		if (lastSeenBatchId != latestBatchId) {
			markNotInLatest();
		} else if (status == ProductStatus.REVIEW) {
			passReview();
		}
	}

	/** Admin checked the item. Without a known price it waits for the feed instead of showing. */
	public void passReview() {
		if (status != ProductStatus.REVIEW) {
			throw new BusinessRuleException("สินค้า " + itemId + " ไม่ได้อยู่ในสถานะ REVIEW");
		}
		this.status = price == null ? ProductStatus.PRICE_PENDING : ProductStatus.OK;
	}

	public void moveTo(long newProductTypeId) {
		this.productTypeId = newProductTypeId;
	}

	public Long getId() {
		return id;
	}

	public long getItemId() {
		return itemId;
	}

	public long getShopId() {
		return shopId;
	}

	public String getShopName() {
		return shopName;
	}

	public ShopType getShopType() {
		return shopType;
	}

	public String getNamePrefix() {
		return namePrefix;
	}

	public String getNameCore() {
		return nameCore;
	}

	public long getProductTypeId() {
		return productTypeId;
	}

	public Long getRuleTypeId() {
		return ruleTypeId;
	}

	public BigDecimal getPrice() {
		return price;
	}

	public String getSoldText() {
		return soldText;
	}

	public BigDecimal getCommissionRate() {
		return commissionRate;
	}

	public BigDecimal getCommissionAmount() {
		return commissionAmount;
	}

	public String getProductUrl() {
		return productUrl;
	}

	public String getAffiliateUrl() {
		return affiliateUrl;
	}

	/** The one place that decides the link people open. */
	public static String link(String affiliateUrl, String productUrl) {
		return affiliateUrl != null ? affiliateUrl : productUrl;
	}

	public String getLink() {
		return link(affiliateUrl, productUrl);
	}

	public String getImageUrl() {
		return imageUrl;
	}

	public BigDecimal getListPrice() {
		return listPrice;
	}

	public Integer getStock() {
		return stock;
	}

	public BigDecimal getItemRating() {
		return itemRating;
	}

	public BigDecimal getShopRating() {
		return shopRating;
	}

	public FeedNeed getFeedNeed() {
		return feedNeed;
	}

	public Instant getFeedSyncedAt() {
		return feedSyncedAt;
	}

	public ProductStatus getStatus() {
		return status;
	}

	public ActiveFlag getActiveFlag() {
		return activeFlag;
	}

	public long getLastSeenBatchId() {
		return lastSeenBatchId;
	}

	public Instant getLastSeenAt() {
		return lastSeenAt;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getDeactivatedAt() {
		return deactivatedAt;
	}

	public DeactivationReason getDeactivationReason() {
		return deactivationReason;
	}

}
