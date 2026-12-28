import { describe, expect, test } from "vitest";
import { formatBytes, imageFileProblem, itemIdTextOf, MAX_IMAGE_BYTES, parseItemId } from "./imageFile";

describe("itemIdTextOf", () => {
  test("drops only the last extension and the spaces around the name", () => {
    expect(itemIdTextOf("23456789012.jpg")).toBe("23456789012");
    expect(itemIdTextOf(" 123 .webp")).toBe("123");
    expect(itemIdTextOf("123.backup.png")).toBe("123.backup");
    expect(itemIdTextOf("123")).toBe("123");
    expect(itemIdTextOf(".png")).toBe(".png");
  });
});

describe("parseItemId", () => {
  test("accepts digits only", () => {
    expect(parseItemId("23456789012")).toBe(23456789012);
    expect(parseItemId(" 42 ")).toBe(42);
  });

  test("refuses what is not an item id", () => {
    for (const text of ["", "SKU-001", "12a", "-5", "1.5", "0", "99999999999999999999"]) {
      expect(parseItemId(text)).toBeNull();
    }
  });
});

describe("imageFileProblem", () => {
  test("passes a JPG, PNG or WEBP up to 5MB", () => {
    expect(imageFileProblem({ name: "1.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES })).toBeNull();
    expect(imageFileProblem({ name: "1.png", type: "image/png", size: 1 })).toBeNull();
    expect(imageFileProblem({ name: "1.webp", type: "image/webp", size: 1 })).toBeNull();
  });

  test("names the file and the reason it is refused", () => {
    expect(imageFileProblem({ name: "1.gif", type: "image/gif", size: 1 })).toBe(
      'ไฟล์ "1.gif" ไม่รองรับ (รองรับเฉพาะ JPG, PNG, WEBP)',
    );
    expect(imageFileProblem({ name: "1.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES + 1 })).toBe(
      'ไฟล์ "1.jpg" มีขนาดใหญ่เกิน 5MB',
    );
  });
});

describe("formatBytes", () => {
  test("uses the largest unit that keeps the number readable", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.5 MB");
    expect(formatBytes(1023 * 1024 * 1024)).toBe("1023.0 MB");
    expect(formatBytes(1024 ** 3)).toBe("1.0 GB");
    expect(formatBytes(3.9 * 1024 ** 3)).toBe("3.9 GB");
  });
});
