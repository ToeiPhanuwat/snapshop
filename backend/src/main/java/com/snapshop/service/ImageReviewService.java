package com.snapshop.service;

import com.snapshop.dto.response.ImageReviewResponse;
import com.snapshop.dto.response.ImageReviewResponse.Item;
import com.snapshop.dto.response.ImageReviewResponse.Picture;
import com.snapshop.repository.ImageGroupKey;
import com.snapshop.repository.ImageReviewItemRow;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.UploadedPictureRow;
import com.snapshop.service.importing.ProductName;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * The same product is sold by many branches. An admin uploads its picture for one of them and confirms here which of
 * the others use it. Items are offered a picture of their own name group and rule group only.
 */
@Service
public class ImageReviewService {

	private final ProductImageRepository repository;
	private final ProductImageService images;

	ImageReviewService(ProductImageRepository repository, ProductImageService images) {
		this.repository = repository;
		this.images = images;
	}

	/** Every group with an uploaded picture, also those where no item is without one; most work first. */
	public List<ImageReviewResponse> groups() {
		List<UploadedPictureRow> pictures = images.uploaded();
		Map<ImageGroupKey, List<UploadedPictureRow>> picturesOf = pictures.stream()
				.collect(Collectors.groupingBy(UploadedPictureRow::group));
		Set<Long> withFile = pictures.stream().map(UploadedPictureRow::itemId).collect(Collectors.toSet());
		return repository.findReviewItems().stream()
				.filter(item -> picturesOf.containsKey(item.group()))
				.collect(Collectors.groupingBy(ImageReviewItemRow::group)).entrySet().stream()
				.map(group -> review(group.getValue(), picturesOf.get(group.getKey()), withFile))
				.sorted(Comparator.comparing(ImageReviewResponse::missingCount).reversed()
						.thenComparing(ImageReviewResponse::typeName)
						.thenComparing(ImageReviewResponse::ruleTypeName, Comparator.nullsLast(Comparator.naturalOrder())))
				.toList();
	}

	/** The groups that have a picture and items without one. */
	public int waitingCount() {
		return (int) groups().stream().filter(group -> group.missingCount() > 0).count();
	}

	public void confirm(long pictureItemId, int version, List<Long> itemIds) {
		images.share(pictureItemId, version, itemIds);
	}

	private static ImageReviewResponse review(List<ImageReviewItemRow> items, List<UploadedPictureRow> pictures,
			Set<Long> withFile) {
		ImageReviewItemRow any = items.getFirst();
		return new ImageReviewResponse(any.typeCode(), any.typeName(), any.ruleTypeName(),
				pictures.stream().map(p -> new Picture(p.itemId(), p.version(), p.url(), p.shopName())).toList(),
				items.stream().map(item -> new Item(item.itemId(), new ProductName(item.namePrefix(), item.nameCore()).raw(),
						item.shopName(), item.price(), item.link(), item.feedImageUrl(),
						withFile.contains(item.pictureItemId()) ? item.pictureItemId() : null)).toList());
	}

}
