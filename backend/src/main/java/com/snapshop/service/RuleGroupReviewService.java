package com.snapshop.service;

import com.snapshop.dto.response.GroupOnSiteResponse;
import com.snapshop.dto.response.RuleGroupReviewResponse;
import com.snapshop.dto.response.RuleGroupReviewResponse.Item;
import com.snapshop.dto.response.RuleGroupReviewResponse.NameGroup;
import com.snapshop.dto.response.RuleGroupReviewResponse.OffCardGroup;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.ProductStatus;
import com.snapshop.enums.TypeKind;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ProductName;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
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
	private final GroupCatalogs catalogs;

	RuleGroupReviewService(MarketplaceProductRepository products, ProductTypeRepository types,
			ImportLockRepository lock, GroupCatalogs catalogs) {
		this.products = products;
		this.types = types;
		this.lock = lock;
		this.catalogs = catalogs;
	}

	/**
	 * Rule groups with items waiting for review, and rule groups not yet confirmed whose items sit in two name groups
	 * or more (nothing waits there, but the name groups can be merged).
	 */
	@Transactional(readOnly = true)
	public List<RuleGroupReviewResponse> pending() {
		Set<Long> ruleTypeIds = new TreeSet<>(products.findRuleTypeIdsWithStatus(ActiveFlag.Y, ProductStatus.REVIEW));
		ruleTypeIds.addAll(products.findUnconfirmedRuleTypeIdsSpanningNameGroups(ActiveFlag.Y));
		Map<String, GroupCatalog> read = new HashMap<>();
		return types.findAllById(ruleTypeIds).stream()
				.sorted(Comparator.comparing(ProductType::getTypeName).thenComparing(ProductType::getCode))
				.map(rule -> review(rule, read.computeIfAbsent(rule.getCategoryCode(), catalogs::of)))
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

	private RuleGroupReviewResponse review(ProductType rule, GroupCatalog catalog) {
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

	private static List<OffCardGroup> alreadyMerged(ProductType rule, Set<Long> nameTypeIds, GroupCatalog catalog) {
		return mergedOffCard(rule.getId(), nameTypeIds, catalog)
				.filter(t -> !catalog.itemsOf(t).isEmpty())
				.map(t -> offCardGroup(t, catalog.cheapestFirst(Stream.of(t))))
				.toList();
	}

	private static List<OffCardGroup> otherRuleGroups(ProductType rule, Set<Long> nameTypeIds, GroupCatalog catalog) {
		return catalog.nameGroups().stream().filter(t -> nameTypeIds.contains(t.getId()))
				.map(ProductType::getMergedIntoTypeId)
				.filter(id -> id != null && !id.equals(rule.getId())).distinct()
				.map(id -> offCardGroup(catalog.byId().get(id),
						catalog.cheapestFirst(mergedOffCard(id, nameTypeIds, catalog))))
				.toList();
	}

	/** The name groups merged into a rule group, without those the card lists. */
	private static Stream<ProductType> mergedOffCard(Long ruleTypeId, Set<Long> nameTypeIds, GroupCatalog catalog) {
		return catalog.nameGroups().stream()
				.filter(t -> ruleTypeId.equals(t.getMergedIntoTypeId()) && !nameTypeIds.contains(t.getId()));
	}

	private static OffCardGroup offCardGroup(ProductType group, List<MarketplaceProduct> visible) {
		return visible.isEmpty() ? new OffCardGroup(group.getCode(), group.getTypeName(), 0, null, null)
				: new OffCardGroup(group.getCode(), group.getTypeName(), visible.size(), visible.getFirst().getPrice(),
						visible.getLast().getPrice());
	}

	/** Similar to the rule group's own name or to the name of one of its name groups. */
	private static List<GroupOnSiteResponse> similarGroups(ProductType rule, Set<Long> nameTypeIds, GroupCatalog catalog) {
		return catalog.similarTo(Stream.concat(Stream.of(rule),
				catalog.nameGroups().stream().filter(t -> nameTypeIds.contains(t.getId())))
				.map(ProductType::getTypeName).toList(), nameTypeIds);
	}

	private static Set<Long> nameTypeIds(List<MarketplaceProduct> members) {
		return members.stream().map(MarketplaceProduct::getProductTypeId)
				.collect(Collectors.toCollection(TreeSet::new));
	}

	private static Item item(MarketplaceProduct p, ProductType rule, String imageUrl) {
		return new Item(p.getItemId(), new ProductName(p.getNamePrefix(), p.getNameCore()).raw(), p.getShopName(),
				p.getPrice(), p.getStatus(), rule.getId().equals(p.getRuleTypeId()), imageUrl, p.getLink());
	}

}
