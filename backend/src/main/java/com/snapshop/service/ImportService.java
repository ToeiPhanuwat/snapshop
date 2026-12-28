package com.snapshop.service;

import com.snapshop.dto.response.ImportPreviewResponse;
import com.snapshop.dto.response.ImportPreviewResponse.SkippedItem;
import com.snapshop.dto.response.ImportResultResponse;
import com.snapshop.enums.ActiveFlag;
import com.snapshop.enums.DeactivationReason;
import com.snapshop.enums.FeedNeed;
import com.snapshop.enums.TypeKind;
import com.snapshop.exception.ImportValidationException;
import com.snapshop.exception.InvalidRequestException;
import com.snapshop.model.ImportBatch;
import com.snapshop.model.MarketplaceProduct;
import com.snapshop.model.ProductType;
import com.snapshop.repository.ImportBatchRepository;
import com.snapshop.repository.ImportLockRepository;
import com.snapshop.repository.ItemType;
import com.snapshop.repository.KeywordRepository;
import com.snapshop.repository.MarketplaceProductRepository;
import com.snapshop.repository.ProductTypeRepository;
import com.snapshop.service.importing.ActiveVersion;
import com.snapshop.service.importing.CsvImportParser;
import com.snapshop.service.importing.CurrentState;
import com.snapshop.service.importing.ImportPlan;
import com.snapshop.service.importing.ImportPlan.NewVersion;
import com.snapshop.service.importing.ImportPlan.SeenAgain;
import com.snapshop.service.importing.ImportPlanner;
import com.snapshop.service.importing.ImportRow;
import com.snapshop.service.importing.TypeRef;
import java.io.InputStream;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Imports one file in one transaction: parse, lock, load state, plan, apply the plan. Also lists past imports. */
@Service
public class ImportService {

	private final CsvImportParser parser;
	private final ImportPlanner planner;
	private final ImportLockRepository lock;
	private final ProductTypeRepository types;
	private final MarketplaceProductRepository products;
	private final ImportBatchRepository batches;
	private final KeywordRepository keywords;

	public ImportService(CsvImportParser parser, ImportPlanner planner, ImportLockRepository lock,
			ProductTypeRepository types, MarketplaceProductRepository products, ImportBatchRepository batches,
			KeywordRepository keywords) {
		this.parser = parser;
		this.planner = planner;
		this.lock = lock;
		this.types = types;
		this.products = products;
		this.batches = batches;
		this.keywords = keywords;
	}

	@Transactional
	public ImportResultResponse importFile(String category, String fileName, InputStream file) {
		List<ImportRow> rows = parser.parse(file);
		lock.lockForThisTransaction();
		Prepared prepared = prepare(category, rows);
		Instant now = Instant.now();
		ImportBatch batch = batches.save(new ImportBatch(category, fileName, prepared.counts(), now));
		new PlanApplier(category, batch.getId(), now, prepared.activeById(), feedNeeds(rows, prepared.plan()))
				.apply(prepared.plan());
		return ImportResultResponse.from(batch);
	}

	/** What the feed has to supply per item. Only noted: an admin starts the look-up, an import never asks Shopee. */
	private static Map<Long, FeedNeed> feedNeeds(List<ImportRow> rows, ImportPlan plan) {
		Set<Long> wanted = Set.copyOf(plan.feedItemIds());
		return rows.stream().filter(r -> wanted.contains(r.itemId())).collect(Collectors.toMap(ImportRow::itemId,
				r -> r.price() == null ? FeedNeed.PRICE : FeedNeed.EXTRAS));
	}

	/** What {@link #importFile} would change, computed by the same code, without writing anything. */
	@Transactional(readOnly = true)
	public ImportPreviewResponse preview(String category, String fileName, InputStream file) {
		Prepared prepared = prepare(category, parser.parse(file));
		return ImportPreviews.of(fileName, prepared.counts(), prepared.plan(), prepared.activeById(),
				prepared.skipped());
	}

	/** The newest imports, newest first. */
	@Transactional(readOnly = true)
	public List<ImportResultResponse> recentImports() {
		return batches.findTop20ByOrderByIdDesc().stream().map(ImportResultResponse::from).toList();
	}

	/** The latest import of every search keyword that has one. */
	@Transactional(readOnly = true)
	public List<ImportResultResponse> latestImports() {
		return batches.findLatestOfEveryKeyword().stream().map(ImportResultResponse::from).toList();
	}

	private Prepared prepare(String category, List<ImportRow> file) {
		if (!keywords.exists(category)) {
			throw new InvalidRequestException("ไม่พบคำค้น " + category);
		}
		Map<Long, String> owners = keywords.findOtherOwners(category, file.stream().map(ImportRow::itemId).toList());
		refuseWhenNothingIsLeft(file, owners);
		List<MarketplaceProduct> active = products.findInCategory(category, ActiveFlag.Y);
		ImportPlan plan = planner.plan(file, loadState(category, active, owners.keySet()));
		return new Prepared(counts(file, plan), plan, byId(active), skipped(file, owners));
	}

	/** Importing no rows would hide every item of the keyword; most likely the wrong keyword was chosen. */
	private static void refuseWhenNothingIsLeft(List<ImportRow> file, Map<Long, String> owners) {
		if (owners.size() == file.size()) {
			throw new ImportValidationException(List.of("สินค้าทุกแถวอยู่กับคำค้นอื่นแล้ว ("
					+ String.join(", ", new TreeSet<>(owners.values())) + ") ตรวจว่าเลือกคำค้นถูก"));
		}
	}

	/** An item can be found by two keywords; it stays with the one that brought it first. */
	private static List<SkippedItem> skipped(List<ImportRow> file, Map<Long, String> owners) {
		return file.stream().filter(r -> owners.containsKey(r.itemId()))
				.map(r -> new SkippedItem(r.itemId(), r.name().raw(), owners.get(r.itemId()))).toList();
	}

	private record Prepared(ImportBatch.Counts counts, ImportPlan plan, Map<Long, MarketplaceProduct> activeById,
			List<SkippedItem> skipped) {
	}

	private CurrentState loadState(String category, List<MarketplaceProduct> active, Set<Long> heldElsewhere) {
		Map<Long, ActiveVersion> activeByItem = active.stream().collect(Collectors.toMap(
				MarketplaceProduct::getItemId,
				p -> new ActiveVersion(p.getId(), p.getItemId(), p.getProductTypeId(), p.getPrice(), p.getStatus())));
		List<ProductType> categoryTypes = types.findByCategoryCode(category);
		return new CurrentState(activeByItem, byItem(products.findItemTypesInCategory(category)),
				byName(categoryTypes, TypeKind.NAME), byItem(products.findItemRuleTypesInCategory(category)),
				byName(categoryTypes, TypeKind.RULE), heldElsewhere);
	}

	/** Later versions win, so an item maps to the group of its newest version. */
	private static Map<Long, Long> byItem(List<ItemType> itemTypes) {
		Map<Long, Long> byItem = new HashMap<>();
		for (ItemType it : itemTypes) {
			byItem.put(it.itemId(), it.productTypeId());
		}
		return byItem;
	}

	private static Map<String, Long> byName(List<ProductType> categoryTypes, TypeKind kind) {
		return categoryTypes.stream().filter(t -> t.getKind() == kind)
				.collect(Collectors.toMap(ProductType::getTypeNameNorm, ProductType::getId));
	}

	private static ImportBatch.Counts counts(List<ImportRow> rows, ImportPlan plan) {
		return new ImportBatch.Counts(rows.size(), (int) plan.newItemCount(), (int) plan.priceChangeCount(),
				plan.seenAgain().size(), plan.notInLatest().size(), plan.newTypes().size());
	}

	private static Map<Long, MarketplaceProduct> byId(List<MarketplaceProduct> active) {
		return active.stream().collect(Collectors.toMap(MarketplaceProduct::getId, Function.identity()));
	}

	/** Writes a plan. Old versions are switched off and flushed before new ones go in (one 'Y' row per item). */
	private final class PlanApplier {

		private final String category;
		private final long batchId;
		private final Instant now;
		private final Map<Long, MarketplaceProduct> activeById;
		private final Map<Long, FeedNeed> feedNeeds;
		private final Map<String, Long> createdTypeIds = new HashMap<>();
		private final Map<String, Long> createdRuleTypeIds = new HashMap<>();

		PlanApplier(String category, long batchId, Instant now, Map<Long, MarketplaceProduct> activeById,
				Map<Long, FeedNeed> feedNeeds) {
			this.category = category;
			this.batchId = batchId;
			this.now = now;
			this.activeById = activeById;
			this.feedNeeds = feedNeeds;
		}

		void apply(ImportPlan plan) {
			plan.newTypes().forEach(t -> createdTypeIds.put(t.normName(), create(TypeKind.NAME, t)));
			plan.newRuleTypes().forEach(t -> createdRuleTypeIds.put(t.normName(), create(TypeKind.RULE, t)));
			plan.newVersions().stream().filter(v -> v.replacesProductId() != null)
					.forEach(v -> activeById.get(v.replacesProductId()).deactivate(DeactivationReason.PRICE_CHANGED, now));
			products.flush();
			plan.newVersions().forEach(this::insert);
			for (SeenAgain s : plan.seenAgain()) {
				seenAgain(activeById.get(s.productId()), s);
			}
			plan.notInLatest().forEach(id -> activeById.get(id).markNotInLatest());
			types.findAllById(plan.reopenedRuleTypeIds()).forEach(ProductType::reopenMergeReview);
		}

		private void seenAgain(MarketplaceProduct product, SeenAgain s) {
			product.markSeen(listing(s.row()), s.status(), batchId, now);
			FeedNeed need = feedNeeds.get(product.getItemId());
			if (need == null) {
				product.priceGivenByFile();
			} else {
				product.needFeed(need);
			}
		}

		private long create(TypeKind kind, ImportPlan.NewType t) {
			return types.save(new ProductType(category, kind, t.name(), t.normName(), now)).getId();
		}

		private void insert(NewVersion v) {
			MarketplaceProduct product = new MarketplaceProduct(listing(v.row()), id(v.type(), createdTypeIds),
					v.ruleType() == null ? null : id(v.ruleType(), createdRuleTypeIds), v.status(), batchId, now);
			product.needFeed(feedNeeds.get(v.row().itemId()));
			if (v.replacesProductId() != null) {
				product.keepLookOf(activeById.get(v.replacesProductId()));
			}
			products.save(product);
		}

		private static long id(TypeRef ref, Map<String, Long> created) {
			return switch (ref) {
				case TypeRef.Existing e -> e.productTypeId();
				case TypeRef.Created c -> created.get(c.normName());
			};
		}

		private static MarketplaceProduct.Listing listing(ImportRow r) {
			return new MarketplaceProduct.Listing(r.itemId(), r.shopId(), r.shopName(), r.name().prefix(),
					r.name().core(), r.price(), r.soldText(), r.commissionRate(), r.commissionAmount(),
					r.productUrl(), r.affiliateUrl());
		}

	}

}
