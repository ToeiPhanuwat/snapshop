import type { Category } from "@/types/api";

/** The name of a search keyword, or its code when no category has it. */
export function keywordName(categories: Category[], code: string): string {
  return categories.flatMap((category) => category.keywords).find((keyword) => keyword.code === code)?.name ?? code;
}
