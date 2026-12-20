package com.snapshop.dto.response;

import java.util.List;

/**
 * Which items of one search keyword have no picture at all.
 *
 * @param totalCount     items that are on the user site or can still get there
 * @param missingItemIds those with neither a feed picture nor an uploaded one, ascending; text, as the export writes them
 */
public record MissingImagesResponse(String code, String name, int totalCount, List<String> missingItemIds) {
}
