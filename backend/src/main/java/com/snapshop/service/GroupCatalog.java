package com.snapshop.service;

import com.snapshop.dto.response.GroupOnSiteResponse;
import com.snapshop.enums.ProductStatus;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.service.importing.SimilarNames;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Stream;

/**
 * The name groups of one search keyword and their current items, read once for everything on a review page.
 *
 * @param nameGroups in order of their code
 * @param byId       the rule groups as well
 * @param uploaded   the pictures admins uploaded, by item
 */
record GroupCatalog(List<ProductType> nameGroups, Map<Long, ProductType> byId,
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

	GroupOnSiteResponse onSite(ProductType group) {
		List<MarketplaceProduct> visible = cheapestFirst(Stream.of(group));
		String imageUrl = visible.stream().map(this::imageUrl).filter(Objects::nonNull).findFirst().orElse(null);
		return new GroupOnSiteResponse(group.getCode(), group.getTypeName(), mergedIntoCode(group), visible.size(),
				visible.isEmpty() ? null : visible.getFirst().getPrice(),
				visible.isEmpty() ? null : visible.getLast().getPrice(), imageUrl);
	}

	/** Name groups the user site shows whose name is similar to one of the wanted ones, without the groups excepted. */
	List<GroupOnSiteResponse> similarTo(List<String> wanted, Set<Long> except) {
		return shown(except, t -> wanted.stream().anyMatch(name -> names.similar(name, t.getTypeName())));
	}

	/** Every name group the user site shows, without the groups excepted. */
	List<GroupOnSiteResponse> others(Set<Long> except) {
		return shown(except, t -> true);
	}

	private List<GroupOnSiteResponse> shown(Set<Long> except, Predicate<ProductType> wanted) {
		return nameGroups.stream()
				.filter(t -> !except.contains(t.getId()))
				.filter(wanted)
				.map(this::onSite)
				.filter(g -> g.visibleCount() > 0)
				.toList();
	}

}
