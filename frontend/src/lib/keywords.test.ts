import { expect, test } from "vitest";
import { CATEGORIES } from "@/test/fixtures";
import { keywordName } from "./keywords";

test("names a keyword of any category, and keeps the code of one it does not know", () => {
  expect(keywordName(CATEGORIES, "EUCERIN")).toBe("Eucerin");
  expect(keywordName(CATEGORIES, "IPHONE")).toBe("iPhone");
  expect(keywordName(CATEGORIES, "GONE")).toBe("GONE");
  expect(keywordName(CATEGORIES, "")).toBe("");
});
