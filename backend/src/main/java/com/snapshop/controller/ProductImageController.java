package com.snapshop.controller;

import com.snapshop.exception.NotFoundException;
import com.snapshop.service.ProductImageService;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves an uploaded picture. Its link carries the picture's version, so a new upload gets a new link and a
 * cached copy of the old one is never shown in its place.
 */
@RestController
@RequestMapping("/api/product-images")
public class ProductImageController {

	private final ProductImageService images;

	public ProductImageController(ProductImageService images) {
		this.images = images;
	}

	@GetMapping("/{itemId}")
	public ResponseEntity<byte[]> image(@PathVariable long itemId) {
		ProductImageService.StoredImage image = images.find(itemId)
				.orElseThrow(() -> new NotFoundException("ไม่มีรูปของรหัสสินค้า " + itemId));
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(image.format().mediaType()))
				.cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
				.body(image.bytes());
	}

}
