import "server-only";

import type { Category, Page, ProductTypeDetail, ProductTypeSummary, TypeSort } from "@/types/api";
import { query, requestOrNull } from "./http";

export async function getProductTypes(params: {
  q?: string;
  category?: string;
  keyword?: string;
  page?: number;
  minOffers?: number;
  sort?: TypeSort;
}): Promise<Page<ProductTypeSummary>> {
  const page = await requestOrNull<Page<ProductTypeSummary>>(
    "/api/product-types" + query({
        q: params.q,
        category: params.category,
        keyword: params.keyword,
        page: params.page,
        size: 24,
        minOffers: params.minOffers || undefined,
        sort: params.sort,
      }),
  );
  if (!page) {
    throw new Error("Backend returned 404 for /api/product-types");
  }
  return page;
}

/** Shop categories and their brands, only those with products on the site. */
export async function getCategories(): Promise<Category[]> {
  const categories = await requestOrNull<Category[]>("/api/categories");
  if (!categories) {
    throw new Error("Backend returned 404 for /api/categories");
  }
  return categories;
}

export function getProductType(code: string): Promise<ProductTypeDetail | null> {
  return requestOrNull<ProductTypeDetail>(`/api/product-types/${encodeURIComponent(code)}`);
}
