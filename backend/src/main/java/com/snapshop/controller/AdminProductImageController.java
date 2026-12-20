package com.snapshop.controller;

import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.dto.response.ProductImageTargetResponse;
import com.snapshop.service.ProductImageService;
import java.io.IOException;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** An admin's own pictures for items, named by item id (the file name of the picture). */
@RestController
@RequestMapping("/api/admin")
public class AdminProductImageController {

	private final ProductImageService images;

	public AdminProductImageController(ProductImageService images) {
		this.images = images;
	}

	/** Which of these item ids exist, with the pictures they have now. */
	@GetMapping("/product-images")
	public List<ProductImageTargetResponse> targets(@RequestParam(defaultValue = "") List<Long> itemIds) {
		return images.targets(itemIds);
	}

	/** Items without any picture, per search keyword, for the admin to export. */
	@GetMapping("/missing-images")
	public List<MissingImagesResponse> missing() {
		return images.missing();
	}

	@PutMapping(path = "/product-images/{itemId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public ProductImageTargetResponse upload(@PathVariable long itemId, @RequestParam MultipartFile file)
			throws IOException {
		return images.upload(itemId, file.getBytes());
	}

}
