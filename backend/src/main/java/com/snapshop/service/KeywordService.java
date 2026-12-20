package com.snapshop.service;

import com.snapshop.dto.request.AddKeywordRequest;
import com.snapshop.dto.response.CategoryResponse;
import com.snapshop.dto.response.KeywordResponse;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.InvalidRequestException;
import com.snapshop.repository.KeywordRepository;
import java.util.List;
import org.springframework.stereotype.Service;

/** The search keywords items are imported by, and the shop categories they belong to. */
@Service
public class KeywordService {

	private final KeywordRepository keywords;

	public KeywordService(KeywordRepository keywords) {
		this.keywords = keywords;
	}

	public List<CategoryResponse> all() {
		return keywords.findAll();
	}

	public List<CategoryResponse> onUserSite() {
		return keywords.findWithVisibleItems();
	}

	public KeywordResponse add(AddKeywordRequest request) {
		if (!keywords.categoryExists(request.categoryCode())) {
			throw new InvalidRequestException("ไม่พบหมวด " + request.categoryCode());
		}
		if (!keywords.add(request)) {
			throw new BusinessRuleException("มีคำค้นรหัส " + request.code() + " แล้ว");
		}
		return new KeywordResponse(request.code(), request.name().strip());
	}

}
