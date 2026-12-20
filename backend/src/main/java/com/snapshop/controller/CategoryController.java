package com.snapshop.controller;

import com.snapshop.dto.response.CategoryResponse;
import com.snapshop.service.KeywordService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CategoryController {

	private final KeywordService keywords;

	public CategoryController(KeywordService keywords) {
		this.keywords = keywords;
	}

	/** Shop categories and keywords that have items on the user site. */
	@GetMapping("/api/categories")
	public List<CategoryResponse> onUserSite() {
		return keywords.onUserSite();
	}

}
