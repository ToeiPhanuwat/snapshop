package com.snapshop.service.feed;

import com.snapshop.model.entity.MarketplaceProduct;
import com.snapshop.model.enums.ActiveFlag;
import com.snapshop.model.enums.DeactivationReason;
import com.snapshop.model.enums.FeedNeed;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.service.feed.FeedPlan.NewPrice;
import com.snapshop.service.feed.FeedPlan.Update;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes what the feed brought back, in one short transaction. It takes the same lock as an import, so a feed
 * write never meets an import writing the same rows; reading the big file happens before, outside the lock.
 */
@Service
class FeedApplier {

	private final FeedPlanner planner;
	private final ImportLockRepository lock;
	private final MarketplaceProductRepository products;

	FeedApplier(FeedPlanner planner, ImportLockRepository lock, MarketplaceProductRepository products) {
		this.planner = planner;
		this.lock = lock;
		this.products = products;
	}

	@Transactional
	void apply(FeedJobs.Check check, FeedReader.Result read) {
		lock.lockForThisTransaction();
		Map<Long, MarketplaceProduct> activeByItem = products
				.findByItemIdInAndActiveFlag(check.itemIds(), ActiveFlag.Y).stream()
				.collect(Collectors.toMap(MarketplaceProduct::getItemId, Function.identity()));
		FeedPlan plan = planner.plan(read.found().values(), targets(activeByItem), feedPriced(activeByItem.values()));
		Instant now = Instant.now();
		Map<Long, MarketplaceProduct> byId = new HashMap<>();
		activeByItem.values().forEach(p -> byId.put(p.getId(), p));
		plan.newPrices().forEach(n -> byId.get(n.replacesProductId()).deactivate(DeactivationReason.PRICE_CHANGED, now));
		products.flush();
		plan.updates().forEach(u -> update(byId.get(u.productId()), u, now));
		plan.newPrices().forEach(n -> insertVersion(byId.get(n.replacesProductId()), n, now));
		if (read.finished()) {
			activeByItem.values().forEach(p -> p.missedInFeed(check.fileId()));
		}
	}

	private static void update(MarketplaceProduct product, Update u, Instant now) {
		if (u.fillPrice()) {
			product.fillPriceFromFeed(u.record().salePrice());
		}
		product.applyFeed(u.record().extras(), u.record().salePrice() != null, now);
	}

	private void insertVersion(MarketplaceProduct old, NewPrice n, Instant now) {
		MarketplaceProduct next = old.nextPriceVersion(n.record().salePrice(), old.getLastSeenBatchId(), now);
		next.applyFeed(n.record().extras(), true, now);
		products.save(next);
	}

	/** Read here, under the lock, because an import may have changed what an item needs since the look-up started. */
	private static Set<Long> feedPriced(Collection<MarketplaceProduct> active) {
		return active.stream().filter(p -> p.getFeedNeed() == FeedNeed.PRICE).map(MarketplaceProduct::getItemId)
				.collect(Collectors.toSet());
	}

	private static Map<Long, FeedTarget> targets(Map<Long, MarketplaceProduct> activeByItem) {
		return activeByItem.values().stream().collect(Collectors.toMap(MarketplaceProduct::getItemId,
				p -> new FeedTarget(p.getId(), p.getItemId(), p.getShopId(), p.getPrice(), p.getStatus())));
	}

}
