package com.snapshop.service;

import com.snapshop.dto.response.AdminProductResponse;
import com.snapshop.dto.response.GroupOnSiteResponse;
import com.snapshop.dto.response.ItemReviewResponse;
import com.snapshop.dto.response.ItemReviewResponse.Item;
import com.snapshop.dto.response.ReviewCountsResponse;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.ProductStatus;
import com.snapshop.exception.ImageStorageException;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ProductName;
import com.snapshop.service.importing.SimilarNames;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * New items that the import file put together with known items of more than one name group. The import chose the group
 * most of them are in; the admin keeps it or picks another one. Items of a rule group are reviewed with that group
 * instead ({@link RuleGroupReviewService}), so an item waits on one page only.
 */
@Service
@Transactional
public class ItemReviewService {

	private static final Logger log = LoggerFactory.getLogger(ItemReviewService.class);

	private final MarketplaceProductRepository products;
	private final ProductTypeRepository types;
	private final ImportLockRepository lock;
	private final GroupCatalogs catalogs;
	private final AdminProductService decisions;
	private final ImageReviewService imageReviews;

	ItemReviewService(MarketplaceProductRepository products, ProductTypeRepository types, ImportLockRepository lock,
			GroupCatalogs catalogs, AdminProductService decisions, ImageReviewService imageReviews) {
		this.products = products;
		this.types = types;
		this.lock = lock;
		this.catalogs = catalogs;
		this.decisions = decisions;
		this.imageReviews = imageReviews;
	}

	@Transactional(readOnly = true)
	public List<ItemReviewResponse> pending() {
		List<MarketplaceProduct> items = products.findByActiveFlagAndStatusAndRuleTypeIdIsNull(ActiveFlag.Y,
				ProductStatus.REVIEW);
		Map<Long, ProductType> groups = types
				.findAllById(items.stream().map(MarketplaceProduct::getProductTypeId).distinct().toList()).stream()
				.collect(Collectors.toMap(ProductType::getId, Function.identity()));
		Map<String, GroupCatalog> read = new HashMap<>();
		return items.stream()
				.sorted(Comparator.comparing((MarketplaceProduct p) -> groups.get(p.getProductTypeId()).getTypeName())
						.thenComparing(MarketplaceProduct::getItemId))
				.map(p -> {
					ProductType group = groups.get(p.getProductTypeId());
					return review(p, group, read.computeIfAbsent(group.getCategoryCode(), catalogs::of));
				})
				.toList();
	}

	@Transactional(readOnly = true)
	public ReviewCountsResponse counts() {
		Set<Long> waiting = Set
				.copyOf(products.findRuleTypeIdsWithStatus(ActiveFlag.Y, ProductStatus.REVIEW));
		Set<Long> mergeable = new HashSet<>(products.findUnconfirmedRuleTypeIdsSpanningNameGroups(ActiveFlag.Y));
		mergeable.removeAll(waiting);
		return new ReviewCountsResponse(
				products.countByActiveFlagAndStatusAndRuleTypeIdIsNull(ActiveFlag.Y, ProductStatus.REVIEW),
				waiting.size(),
				products.countByActiveFlagAndStatusAndRuleTypeIdIsNotNull(ActiveFlag.Y, ProductStatus.REVIEW),
				mergeable.size(), imageGroups());
	}

	/** Null when the picture folder cannot be read: what waits on the other pages does not depend on it. */
	private Integer imageGroups() {
		try {
			return imageReviews.waitingCount();
		} catch (ImageStorageException e) {
			log.error(e.getMessage(), e);
			return null;
		}
	}

	/**
	 * Puts the item in the group and passes its review, both or neither. Same lock as the import, so an import never
	 * runs half-way through.
	 */
	public AdminProductResponse confirm(long itemId, String productTypeCode) {
		lock.lockForThisTransaction();
		decisions.move(itemId, productTypeCode);
		return decisions.resolveReview(itemId);
	}

	private static ItemReviewResponse review(MarketplaceProduct p, ProductType group, GroupCatalog catalog) {
		String name = new ProductName(p.getNamePrefix(), p.getNameCore()).raw();
		List<GroupOnSiteResponse> closestFirst = alternatives(name, group, catalog).stream()
				.sorted(Comparator
						.comparingDouble((GroupOnSiteResponse g) -> SimilarNames.closeness(name, g.name())).reversed())
				.toList();
		return new ItemReviewResponse(new Item(p.getItemId(), name, p.getShopName(), p.getShopType(), p.getPrice(),
				catalog.imageUrl(p), p.getLink()), catalog.onSite(group), closestFirst);
	}

	/** In a keyword with few groups no word may tell them apart, so that none counts as similar: then all are offered. */
	private static List<GroupOnSiteResponse> alternatives(String name, ProductType group, GroupCatalog catalog) {
		Set<Long> chosen = Set.of(group.getId());
		List<GroupOnSiteResponse> similar = catalog.similarTo(List.of(name, group.getTypeName()), chosen);
		return similar.isEmpty() ? catalog.others(chosen) : similar;
	}

}
