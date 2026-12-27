import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { CATEGORIES, importResult } from "@/test/fixtures";
import { ImportHistory } from "./ImportHistory";

describe("ImportHistory", () => {
  test("says nothing was imported yet", () => {
    render(<ImportHistory imports={[]} categories={CATEGORIES} />);
    expect(screen.getByText("ยังไม่เคยนำเข้า")).toBeInTheDocument();
  });

  test("shows each import's time, keyword, file and counts", () => {
    render(
      <ImportHistory
        categories={CATEGORIES}
        imports={[
          importResult({
            batchId: 9,
            categoryCode: "EUCERIN",
            importedAt: "2026-01-01T17:30:00Z",
            sourceFiles: "drpong_20260101.csv",
            rowCount: 1192,
            insertedCount: 12,
            priceChangedCount: 3,
            notInLatestCount: 7,
            newTypeCount: 2,
          }),
        ]}
      />,
    );
    expect(screen.getAllByRole("cell").map((td) => td.textContent)).toEqual([
      "2 ม.ค. 2569 00:30",
      "Eucerin",
      "drpong_20260101.csv",
      "1,192",
      "12",
      "3",
      "7",
      "2",
    ]);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "เวลา",
      "คำค้น",
      "ไฟล์",
      "แถว",
      "ใหม่",
      "ราคาเปลี่ยน",
      "ซ่อน",
      "กลุ่มใหม่",
    ]);
  });
});
