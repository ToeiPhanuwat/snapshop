package com.snapshop.controller;

import com.snapshop.dto.request.ConfirmImageReviewRequest;
import com.snapshop.dto.response.ImageReviewResponse;
import com.snapshop.service.ImageReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Review of an uploaded picture before other items of the same product use it (REVIEW รูปสินค้า). */
@RestController
@RequestMapping("/api/admin/image-reviews")
public class AdminImageReviewController {

	private final ImageReviewService service;

	public AdminImageReviewController(ImageReviewService service) {
		this.service = service;
	}

	@GetMapping
	public List<ImageReviewResponse> groups() {
		return service.groups();
	}

	@PostMapping("/confirm")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void confirm(@Valid @RequestBody ConfirmImageReviewRequest request) {
		service.confirm(request.pictureItemId(), request.version(), request.itemIds());
	}

}
