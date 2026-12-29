package com.snapshop.service;

import com.snapshop.dto.request.AdminProductSearchRequest;
import com.snapshop.dto.request.TypeSearchRequest;
import com.snapshop.dto.response.AdminProductDetailResponse;
import com.snapshop.dto.response.AdminProductResponse;
import com.snapshop.dto.response.AdminProductTypeResponse;
import com.snapshop.dto.response.PageResponse;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.AdminProductStatus;
import com.snapshop.enums.AdminTypeStatus;
import com.snapshop.enums.DeactivationReason;
import com.snapshop.enums.TypeKind;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.AdminProductDetailRepository;
import com.snapshop.repository.AdminProductDetailRow;
import com.snapshop.repository.AdminProductRow;
import com.snapshop.repository.ImportBatchRepository;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.ProductQueryRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ProductName;
import java.time.Instant;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin decisions the import cannot make: resolve REVIEW, move an item to another type, take it off sale and
 * put it back.
 */
@Service
@Transactional
public class AdminProductService {

	private final MarketplaceProductRepository products;
	private final ProductTypeRepository types;
	private final ProductQueryRepository queries;
	private final AdminProductDetailRepository details;
	private final ImportLockRepository importLock;
	private final ImportBatchRepository batches;
	private final ProductImageRepository images;

	public AdminProductService(MarketplaceProductRepository products, ProductTypeRepository types,
			ProductQueryRepository queries, AdminProductDetailRepository details, ImportLockRepository importLock,
			ImportBatchRepository batches, ProductImageRepository images) {
		this.products = products;
		this.types = types;
		this.queries = queries;
		this.details = details;
		this.importLock = importLock;
		this.batches = batches;
		this.images = images;
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminProductResponse> products(AdminProductSearchRequest request) {
		return queries.findAdminProducts(request).map(AdminProductService::response);
	}

	/** One item with everything stored about it, on sale or discontinued. */
	@Transactional(readOnly = true)
	public AdminProductDetailResponse product(long itemId) {
		AdminProductRow listed = queries.findAdminProduct(itemId)
				.orElseThrow(() -> new NotFoundException("ไม่พบสินค้า " + itemId));
		AdminProductDetailRow d = details.find(listed.productId());
		return new AdminProductDetailResponse(response(listed), d.sales(), d.shop(), d.groups(), d.feed(), d.imports(),
				d.priceSince(), d.priceUntil(), queries.findPriceHistory(itemId));
	}

	@Transactional(readOnly = true)
	public Map<AdminProductStatus, Long> statusCounts(AdminProductSearchRequest request) {
		return queries.countAdminProductsByStatus(request);
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminProductTypeResponse> types(TypeSearchRequest request) {
		return queries.findAdminTypes(request);
	}

	@Transactional(readOnly = true)
	public Map<AdminTypeStatus, Long> typeStatusCounts(TypeSearchRequest request) {
		return queries.countAdminTypesByStatus(request);
	}

	public AdminProductResponse resolveReview(long itemId) {
		current(itemId).passReview();
		return reload(itemId);
	}

	/**
	 * Moves every version of the item, so its price history stays with it. Only within the item's search keyword: an
	 * import of either keyword would otherwise skip or hide the item. A picture shared within the group it leaves shows
	 * another product, so the item goes back to waiting for one.
	 */
	public AdminProductResponse move(long itemId, String productTypeCode) {
		ProductType from = types.findById(current(itemId).getProductTypeId()).orElseThrow();
		ProductType target = types.findByCode(productTypeCode)
				.orElseThrow(() -> new NotFoundException("ไม่พบกลุ่มสินค้า " + productTypeCode));
		if (target.getKind() != TypeKind.NAME) {
			throw new BusinessRuleException("ย้ายเข้ากลุ่มตามกฎไม่ได้ ใช้หน้า REVIEW กลุ่มตามกฎเพื่อรวมกลุ่ม");
		}
		if (!target.getCategoryCode().equals(from.getCategoryCode())) {
			throw new BusinessRuleException("ย้ายข้ามคำค้นไม่ได้ เลือกกลุ่มที่อยู่ในคำค้นเดียวกับสินค้า");
		}
		if (!target.getId().equals(from.getId())) {
			products.findByItemIdOrderByIdDesc(itemId).forEach(p -> p.moveTo(target.getId()));
			images.stopSharing(itemId);
		}
		return reload(itemId);
	}

	public void markDiscontinued(long itemId) {
		current(itemId).deactivate(DeactivationReason.DISCONTINUED, Instant.now());
	}

	/**
	 * Puts a discontinued item back on sale; it shows again only if the latest import of its keyword found it. An item
	 * already on sale stays as it is. Waits for a running import, which
	 * may be putting the same item back as a new version.
	 */
	public AdminProductResponse reactivate(long itemId) {
		importLock.lockForThisTransaction();
		MarketplaceProduct newest = products.findByItemIdOrderByIdDesc(itemId).stream().findFirst()
				.orElseThrow(() -> new NotFoundException("ไม่พบสินค้า " + itemId));
		if (newest.getDeactivationReason() == DeactivationReason.DISCONTINUED) {
			newest.reactivate(batches.findLatestIdForType(newest.getProductTypeId()));
		}
		return reload(itemId);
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
