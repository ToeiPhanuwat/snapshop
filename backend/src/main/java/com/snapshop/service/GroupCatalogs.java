package com.snapshop.service;

import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.TypeKind;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.SimilarNames;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Reads the {@link GroupCatalog} of a search keyword. */
@Component
class GroupCatalogs {

	private final MarketplaceProductRepository products;
	private final ProductTypeRepository types;
	private final ProductImageRepository images;

	GroupCatalogs(MarketplaceProductRepository products, ProductTypeRepository types, ProductImageRepository images) {
		this.products = products;
		this.types = types;
		this.images = images;
	}

	GroupCatalog of(String categoryCode) {
		List<ProductType> all = types.findByCategoryCode(categoryCode);
		List<ProductType> nameGroups = all.stream().filter(t -> t.getKind() == TypeKind.NAME)
				.sorted(Comparator.comparing(ProductType::getCode)).toList();
		List<MarketplaceProduct> items = products.findByProductTypeIdInAndActiveFlagOrderByItemId(
				nameGroups.stream().map(ProductType::getId).toList(), ActiveFlag.Y);
		return new GroupCatalog(nameGroups,
				all.stream().collect(Collectors.toMap(ProductType::getId, Function.identity())),
				items.stream().collect(Collectors.groupingBy(MarketplaceProduct::getProductTypeId)),
				images.findUploadedUrls(items.stream().map(MarketplaceProduct::getItemId).toList()),
				new SimilarNames(nameGroups.stream().map(ProductType::getTypeName).toList()));
	}

}
