package com.snapshop.controller;

import com.snapshop.dto.request.AddKeywordRequest;
import com.snapshop.dto.response.CategoryResponse;
import com.snapshop.dto.response.KeywordResponse;
import com.snapshop.service.KeywordService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/keywords")
public class AdminKeywordController {

	private final KeywordService keywords;

	public AdminKeywordController(KeywordService keywords) {
		this.keywords = keywords;
	}

	/** Every shop category with its keywords. */
	@GetMapping
	public List<CategoryResponse> all() {
		return keywords.all();
	}

	@PostMapping
	public KeywordResponse add(@Valid @RequestBody AddKeywordRequest request) {
		return keywords.add(request);
	}

}
