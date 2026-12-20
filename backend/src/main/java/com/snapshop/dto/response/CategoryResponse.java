package com.snapshop.dto.response;

import java.util.List;

/** A shop category with the search keywords under it, by name. */
public record CategoryResponse(String code, String name, List<KeywordResponse> keywords) {
}
