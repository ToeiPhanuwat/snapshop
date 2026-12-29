package com.snapshop.service;

import com.snapshop.dto.request.ConfirmImageReviewRequest;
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

	/**
	 * Every group with an uploaded picture, also those where no item is without one. The largest comes first, so a
	 * group keeps its place once some of its items have the picture.
	 */
	public List<ImageReviewResponse> groups() {
		List<UploadedPictureRow> pictures = images.uploaded();
		Map<ImageGroupKey, List<UploadedPictureRow>> picturesOf = pictures.stream()
				.collect(Collectors.groupingBy(UploadedPictureRow::group));
		Set<String> urls = pictures.stream().map(UploadedPictureRow::url).collect(Collectors.toSet());
		return repository.findReviewItems().stream()
				.filter(item -> picturesOf.containsKey(item.group()))
				.collect(Collectors.groupingBy(ImageReviewItemRow::group)).entrySet().stream()
				.map(group -> review(group.getValue(), picturesOf.get(group.getKey()), urls))
				.sorted(Comparator.comparing((ImageReviewResponse group) -> group.items().size()).reversed()
						.thenComparing(ImageReviewResponse::typeName)
						.thenComparing(ImageReviewResponse::ruleTypeName, Comparator.nullsLast(Comparator.naturalOrder())))
				.toList();
	}

	/** The groups that have a picture and items without one. */
	public int waitingCount() {
		return (int) groups().stream().filter(group -> group.missingCount() > 0).count();
	}

	public void confirm(ConfirmImageReviewRequest request) {
		images.share(request.pictureItemId(), request.version(), request.items());
	}

	private static ImageReviewResponse review(List<ImageReviewItemRow> items, List<UploadedPictureRow> pictures,
			Set<String> urls) {
		ImageReviewItemRow any = items.getFirst();
		return new ImageReviewResponse(any.typeCode(), any.typeName(), any.ruleTypeName(),
				pictures.stream().map(p -> new Picture(p.file().itemId(), p.file().version(), p.url(), p.shopName(),
						p.sharedCount())).toList(),
				items.stream().map(item -> new Item(item.itemId(), new ProductName(item.namePrefix(), item.nameCore()).raw(),
						item.shopName(), item.price(), item.link(), item.feedImageUrl(),
						urls.contains(item.recordedImageUrl()) ? item.recordedImageUrl() : null,
						item.recordedImageUrl())).toList());
	}

}
