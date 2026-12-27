import { describe, expect, test } from "vitest";
import { csvFileProblem, MAX_CSV_BYTES } from "./csvFile";

const file = (name: string, size = 100) => ({ name, size });

describe("csvFileProblem", () => {
  test("takes one .csv file, however its extension is written", () => {
    expect(csvFileProblem([file("drpong.csv")])).toBeNull();
    expect(csvFileProblem([file("DRPONG.CSV")])).toBeNull();
  });

  test("has nothing to say when no file was chosen", () => {
    expect(csvFileProblem([])).toBeNull();
  });

  test("judges by the name, not the type: Windows with Excel calls a .csv an Excel file", () => {
    expect(csvFileProblem([new File(["x"], "drpong.csv", { type: "application/vnd.ms-excel" })])).toBeNull();
    expect(csvFileProblem([new File(["x"], "drpong.xlsx", { type: "text/csv" })])).toMatch(/^ไฟล์ "drpong.xlsx" ไม่ใช่ \.csv/);
  });

  test.each(["drpong.csv.xlsx", "drpong_csv", "csv"])("refuses %s and says how to save it", (name) => {
    expect(csvFileProblem([file(name)])).toBe(
      `ไฟล์ "${name}" ไม่ใช่ .csv — ถ้าเป็นไฟล์ Excel ให้บันทึกเป็น CSV UTF-8 ก่อน`,
    );
  });

  test("takes a file of exactly 5 MB and refuses one byte more", () => {
    expect(MAX_CSV_BYTES).toBe(5 * 1024 * 1024);
    expect(csvFileProblem([file("big.csv", MAX_CSV_BYTES)])).toBeNull();
    expect(csvFileProblem([file("big.csv", MAX_CSV_BYTES + 1)])).toBe('ไฟล์ "big.csv" ใหญ่ 5.0 MB เกิน 5 MB');
  });

  test("refuses several files at once, whatever they are", () => {
    expect(csvFileProblem([file("a.csv"), file("b.csv"), file("c.xlsx")])).toBe(
      "วางได้ครั้งละ 1 ไฟล์ (วางมา 3 ไฟล์) ยังไม่ได้เปลี่ยนอะไร",
    );
  });
});
