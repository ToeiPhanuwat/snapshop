package com.snapshop.service;

import com.snapshop.dto.request.AdminProductSearchRequest;
import com.snapshop.dto.request.TypeSearchRequest;
import com.snapshop.dto.response.AdminProductResponse;
import com.snapshop.dto.response.AdminProductTypeResponse;
import com.snapshop.dto.response.PageResponse;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.DeactivationReason;
import com.snapshop.enums.TypeKind;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.AdminProductRow;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductQueryRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ProductName;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admin decisions the import cannot make: resolve REVIEW, move an item to another type, mark it discontinued. */
@Service
@Transactional
public class AdminProductService {

	private final MarketplaceProductRepository products;
	private final ProductTypeRepository types;
	private final ProductQueryRepository queries;

	public AdminProductService(MarketplaceProductRepository products, ProductTypeRepository types,
			ProductQueryRepository queries) {
		this.products = products;
		this.types = types;
		this.queries = queries;
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminProductResponse> products(AdminProductSearchRequest request) {
		return queries.findAdminProducts(request).map(AdminProductService::response);
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminProductTypeResponse> types(TypeSearchRequest request) {
		return queries.findAdminTypes(request);
	}

	public AdminProductResponse resolveReview(long itemId) {
		current(itemId).passReview();
		return reload(itemId);
	}

	/**
	 * Moves every version of the item, so its price history stays with it. Only within the item's search keyword: an
	 * import of either keyword would otherwise skip or hide the item.
	 */
	public AdminProductResponse move(long itemId, String productTypeCode) {
		ProductType from = types.findById(current(itemId).getProductTypeId()).orElseThrow();
		ProductType target = types.findByCode(productTypeCode)
				.orElseThrow(() -> new NotFoundException("ไม่พบกลุ่มสินค้า " + productTypeCode));
		if (target.getKind() != TypeKind.NAME) {
			throw new BusinessRuleException("ย้ายเข้ากลุ่ม R ไม่ได้ ใช้หน้า REVIEW กลุ่ม R เพื่อรวมกลุ่ม");
		}
		if (!target.getCategoryCode().equals(from.getCategoryCode())) {
			throw new BusinessRuleException("ย้ายข้ามคำค้นไม่ได้ เลือกกลุ่มที่อยู่ในคำค้นเดียวกับสินค้า");
		}
		products.findByItemIdOrderByIdDesc(itemId).forEach(p -> p.moveTo(target.getId()));
		return reload(itemId);
	}

	public void markDiscontinued(long itemId) {
		current(itemId).deactivate(DeactivationReason.DISCONTINUED, Instant.now());
	}

	private MarketplaceProduct current(long itemId) {
		return products.findByItemIdAndActiveFlag(itemId, ActiveFlag.Y)
				.orElseThrow(() -> new NotFoundException("ไม่พบสินค้าปัจจุบัน " + itemId));
	}

	private AdminProductResponse reload(long itemId) {
		products.flush();
		return queries.findAdminProduct(itemId).map(AdminProductService::response).orElseThrow();
	}

	private static AdminProductResponse response(AdminProductRow p) {
		return new AdminProductResponse(p.productId(), p.itemId(), new ProductName(p.namePrefix(), p.nameCore()).raw(),
				p.shopName(), p.shopType(), p.price(), p.status(), p.productTypeCode(), p.typeName(), p.onUserSite(),
				p.lastSeenAt(), p.link(), p.imageUrl());
	}

}
