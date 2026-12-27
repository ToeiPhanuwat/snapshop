package com.snapshop.service;

import com.snapshop.dto.response.RuleGroupReviewResponse;
import com.snapshop.dto.response.RuleGroupReviewResponse.Item;
import com.snapshop.dto.response.RuleGroupReviewResponse.NameGroup;
import com.snapshop.dto.response.RuleGroupReviewResponse.OffCardGroup;
import com.snapshop.dto.response.RuleGroupReviewResponse.SimilarGroup;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.ProductStatus;
import com.snapshop.enums.TypeKind;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ProductName;
import com.snapshop.service.importing.SimilarNames;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The admin compares a rule group (กลุ่มตามกฎ) with the name groups (กลุ่มตามชื่อ) its items sit in, ticks the name groups to
 * merge into it, and confirms. Confirming merges the ticked name groups whole, passes every item of the rule group and
 * marks it confirmed, so it leaves the list until an import adds an item to it.
 */
@Service
@Transactional
public class RuleGroupReviewService {

	private final MarketplaceProductRepository products;
	private final ProductTypeRepository types;
	private final ImportLockRepository lock;
	private final ProductImageRepository images;

	public RuleGroupReviewService(MarketplaceProductRepository products, ProductTypeRepository types,
			ImportLockRepository lock, ProductImageRepository images) {
		this.products = products;
		this.types = types;
		this.lock = lock;
		this.images = images;
	}

	/**
	 * Rule groups with items waiting for review, and rule groups not yet confirmed whose items sit in two name groups
	 * or more (nothing waits there, but the name groups can be merged).
	 */
	@Transactional(readOnly = true)
	public List<RuleGroupReviewResponse> pending() {
		Set<Long> ruleTypeIds = new TreeSet<>(products.findRuleTypeIdsWithStatus(ActiveFlag.Y, ProductStatus.REVIEW));
		ruleTypeIds.addAll(products.findUnconfirmedRuleTypeIdsSpanningNameGroups(ActiveFlag.Y));
		Map<String, Catalog> catalogs = new HashMap<>();
		return types.findAllById(ruleTypeIds).stream()
				.sorted(Comparator.comparing(ProductType::getTypeName).thenComparing(ProductType::getCode))
				.map(rule -> review(rule, catalogs.computeIfAbsent(rule.getCategoryCode(), this::catalog)))
				.toList();
	}

	/** Same lock as the import, so an import never runs half-way through a confirmation. Idempotent. */
	public void confirm(String ruleCode, List<String> mergeTypeCodes) {
		lock.lockForThisTransaction();
		ProductType rule = types.findByCode(ruleCode).filter(t -> t.getKind() == TypeKind.RULE)
				.orElseThrow(() -> new NotFoundException("ไม่พบกลุ่มตามกฎ " + ruleCode));
		List<MarketplaceProduct> members = products.findByRuleTypeIdAndActiveFlag(rule.getId(), ActiveFlag.Y);
		Set<Long> nameTypeIds = nameTypeIds(members);
		for (String code : mergeTypeCodes) {
			ProductType nameGroup = types.findByCode(code)
					.orElseThrow(() -> new NotFoundException("ไม่พบกลุ่มสินค้า " + code));
			if (!nameTypeIds.contains(nameGroup.getId())) {
				throw new BusinessRuleException("กลุ่ม " + code + " ไม่มีสินค้าของกลุ่มตามกฎ " + ruleCode);
			}
			nameGroup.mergeInto(rule);
		}
		members.stream().filter(p -> p.getStatus() == ProductStatus.REVIEW).forEach(MarketplaceProduct::passReview);
		rule.markMergeReviewed(Instant.now());
	}

	private RuleGroupReviewResponse review(ProductType rule, Catalog catalog) {
		List<MarketplaceProduct> members = catalog.membersOf(rule);
		Set<Long> nameTypeIds = nameTypeIds(members);
		int pending = (int) members.stream().filter(p -> p.getStatus() == ProductStatus.REVIEW).count();
		List<NameGroup> nameGroups = catalog.nameGroups().stream().filter(t -> nameTypeIds.contains(t.getId()))
				.map(t -> new NameGroup(t.getCode(), t.getTypeName(), catalog.mergedIntoCode(t),
						catalog.itemsOf(t).stream().map(p -> item(p, rule, catalog.imageUrl(p))).toList()))
				.toList();
		return new RuleGroupReviewResponse(rule.getCode(), rule.getTypeName(), pending, nameGroups,
				alreadyMerged(rule, nameTypeIds, catalog), otherRuleGroups(rule, nameTypeIds, catalog),
				similarGroups(rule, nameTypeIds, catalog));
	}

	private static List<OffCardGroup> alreadyMerged(ProductType rule, Set<Long> nameTypeIds, Catalog catalog) {
		return mergedOffCard(rule.getId(), nameTypeIds, catalog)
				.filter(t -> !catalog.itemsOf(t).isEmpty())
				.map(t -> offCardGroup(t, catalog.cheapestFirst(Stream.of(t))))
				.toList();
	}

	private static List<OffCardGroup> otherRuleGroups(ProductType rule, Set<Long> nameTypeIds, Catalog catalog) {
		return catalog.nameGroups().stream().filter(t -> nameTypeIds.contains(t.getId()))
				.map(ProductType::getMergedIntoTypeId)
				.filter(id -> id != null && !id.equals(rule.getId())).distinct()
				.map(id -> offCardGroup(catalog.byId().get(id),
						catalog.cheapestFirst(mergedOffCard(id, nameTypeIds, catalog))))
				.toList();
	}

	/** The name groups merged into a rule group, without those the card lists. */
	private static Stream<ProductType> mergedOffCard(Long ruleTypeId, Set<Long> nameTypeIds, Catalog catalog) {
		return catalog.nameGroups().stream()
				.filter(t -> ruleTypeId.equals(t.getMergedIntoTypeId()) && !nameTypeIds.contains(t.getId()));
	}

	private static OffCardGroup offCardGroup(ProductType group, List<MarketplaceProduct> visible) {
		return visible.isEmpty() ? new OffCardGroup(group.getCode(), group.getTypeName(), 0, null, null)
				: new OffCardGroup(group.getCode(), group.getTypeName(), visible.size(), visible.getFirst().getPrice(),
						visible.getLast().getPrice());
	}

	/** Similar to the rule group's own name or to the name of one of its name groups. */
	private static List<SimilarGroup> similarGroups(ProductType rule, Set<Long> nameTypeIds, Catalog catalog) {
		List<String> names = Stream.concat(Stream.of(rule),
				catalog.nameGroups().stream().filter(t -> nameTypeIds.contains(t.getId())))
				.map(ProductType::getTypeName).toList();
		return catalog.nameGroups().stream()
				.filter(t -> !nameTypeIds.contains(t.getId()))
				.filter(t -> names.stream().anyMatch(name -> catalog.names().similar(name, t.getTypeName())))
				.flatMap(t -> similarGroup(t, catalog).stream())
				.toList();
	}

	/** Empty when the user site shows none of the group's items. */
	private static Optional<SimilarGroup> similarGroup(ProductType group, Catalog catalog) {
		List<MarketplaceProduct> visible = catalog.cheapestFirst(Stream.of(group));
		if (visible.isEmpty()) {
			return Optional.empty();
		}
		String imageUrl = visible.stream().map(catalog::imageUrl).filter(Objects::nonNull).findFirst().orElse(null);
		return Optional.of(new SimilarGroup(group.getCode(), group.getTypeName(), catalog.mergedIntoCode(group),
				visible.size(), visible.getFirst().getPrice(), visible.getLast().getPrice(), imageUrl));
	}

	private Catalog catalog(String categoryCode) {
		List<ProductType> all = types.findByCategoryCode(categoryCode);
		List<ProductType> nameGroups = all.stream().filter(t -> t.getKind() == TypeKind.NAME)
				.sorted(Comparator.comparing(ProductType::getCode)).toList();
		List<MarketplaceProduct> items = products.findByProductTypeIdInAndActiveFlagOrderByItemId(
				nameGroups.stream().map(ProductType::getId).toList(), ActiveFlag.Y);
		return new Catalog(nameGroups,
				all.stream().collect(Collectors.toMap(ProductType::getId, Function.identity())),
				items.stream().collect(Collectors.groupingBy(MarketplaceProduct::getProductTypeId)),
				images.findUploadedUrls(items.stream().map(MarketplaceProduct::getItemId).toList()),
				new SimilarNames(nameGroups.stream().map(ProductType::getTypeName).toList()));
	}

	private static Set<Long> nameTypeIds(List<MarketplaceProduct> members) {
		return members.stream().map(MarketplaceProduct::getProductTypeId)
				.collect(Collectors.toCollection(TreeSet::new));
	}

	private static Item item(MarketplaceProduct p, ProductType rule, String imageUrl) {
		return new Item(p.getItemId(), new ProductName(p.getNamePrefix(), p.getNameCore()).raw(), p.getShopName(),
				p.getPrice(), p.getStatus(), rule.getId().equals(p.getRuleTypeId()), imageUrl, p.getLink());
	}

	/** The name groups of one search keyword and their current items, read once for all its rule groups. */
	private record Catalog(List<ProductType> nameGroups, Map<Long, ProductType> byId,
			Map<Long, List<MarketplaceProduct>> itemsByGroup, Map<Long, String> uploaded, SimilarNames names) {

		List<MarketplaceProduct> itemsOf(ProductType group) {
			return itemsByGroup.getOrDefault(group.getId(), List.of());
		}

		/** The groups' items that the user site shows. */
		List<MarketplaceProduct> cheapestFirst(Stream<ProductType> groups) {
			return groups.flatMap(t -> itemsOf(t).stream()).filter(p -> p.getStatus() == ProductStatus.OK)
					.sorted(Comparator.comparing(MarketplaceProduct::getPrice)).toList();
		}

		List<MarketplaceProduct> membersOf(ProductType rule) {
			return itemsByGroup.values().stream().flatMap(List::stream)
					.filter(p -> rule.getId().equals(p.getRuleTypeId())).toList();
		}

		String mergedIntoCode(ProductType group) {
			return group.getMergedIntoTypeId() == null ? null : byId.get(group.getMergedIntoTypeId()).getCode();
		}

		/** The picture follows the user site's rule: the feed's, else the uploaded one. */
		String imageUrl(MarketplaceProduct p) {
			return p.getImageUrl() != null ? p.getImageUrl() : uploaded.get(p.getItemId());
		}

	}

}
