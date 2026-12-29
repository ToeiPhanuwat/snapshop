package com.snapshop.controller;

import com.snapshop.dto.request.MoveProductRequest;
import com.snapshop.dto.response.AdminProductResponse;
import com.snapshop.dto.response.ItemReviewResponse;
import com.snapshop.dto.response.ReviewCountsResponse;
import com.snapshop.service.ItemReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Review of the group chosen for single items (REVIEW กลุ่มสินค้า), and what waits on every review page. */
@RestController
@RequestMapping("/api/admin")
public class AdminItemReviewController {

	private final ItemReviewService service;

	public AdminItemReviewController(ItemReviewService service) {
		this.service = service;
	}

	@GetMapping("/item-reviews")
	public List<ItemReviewResponse> pending() {
		return service.pending();
	}

	@PostMapping("/item-reviews/{itemId}/confirm")
	public AdminProductResponse confirm(@PathVariable long itemId, @Valid @RequestBody MoveProductRequest request) {
		return service.confirm(itemId, request.productTypeCode());
	}

	/** Counts only: every admin page asks for them. */
	@GetMapping("/review-counts")
	public ReviewCountsResponse counts() {
		return service.counts();
	}

}
