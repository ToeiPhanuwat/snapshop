import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { importPreview } from "@/test/fixtures";
import { ImportPreviewView } from "./ImportPreviewView";

describe("ImportPreviewView", () => {
  test("shows every count of what the import would change", () => {
    render(
      <ImportPreviewView
        keywordName="Dr. PONG"
        preview={importPreview({
          rowCount: 1192,
          insertedCount: 12,
          priceChangedCount: 3,
          unchangedCount: 1176,
          notInLatestCount: 7,
          newTypeCount: 2,
          feedItemCount: 15,
          ruleReviewCount: 89,
          autoPassedCount: 6,
          skipped: [{ itemId: 9, name: "Set", keywordName: "Eucerin" }],
        })}
      />,
    );
    const labels = screen.getAllByRole("term").map((dt) => dt.textContent);
    const values = screen.getAllByRole("definition").map((dd) => dd.textContent);
    expect(labels.map((label, i) => `${label} ${values[i]}`)).toEqual([
      // together the four after the first make up the rows of the file
      "แถวในไฟล์ 1,192",
      "รายการใหม่ 12",
      "ราคาเปลี่ยน 3",
      "ราคาเท่าเดิม 1,176",
      "ข้าม 1",
      "จะถูกซ่อน 7",
      "กลุ่มใหม่ 2",
      "รอเช็คกับ feed 15",
      "รอ REVIEW กลุ่มตามกฎ 89",
      "กลุ่มตามกฎผ่านอัตโนมัติ 6",
    ]);
  });

  test("says which keyword it was computed for, and that nothing is saved", () => {
    render(<ImportPreviewView preview={importPreview()} keywordName="Eucerin" />);
    expect(screen.getByRole("heading", { name: "พรีวิว Eucerin" })).toBeInTheDocument();
    expect(screen.getByText(/ยังไม่มีอะไรถูกบันทึก/)).toBeInTheDocument();
  });

  test("says which keyword already holds an item that is left out", () => {
    render(
      <ImportPreviewView keywordName="Dr. PONG" preview={importPreview({ skipped: [{ itemId: 9, name: "Set", keywordName: "Eucerin" }] })} />,
    );
    expect(screen.getByText("ข้าม (อยู่กับคำค้นอื่นแล้ว) (1)")).toBeInTheDocument();
    expect(screen.getByText(/Set/).closest("li")).toHaveTextContent("9 Set อยู่กับ Eucerin");
  });

  test("says a section is empty", () => {
    render(<ImportPreviewView preview={importPreview()} keywordName="Dr. PONG" />);
    expect(screen.getByText("ราคาเปลี่ยน (0)")).toBeInTheDocument();
    expect(screen.getAllByText("ไม่มี")).toHaveLength(6);
  });

  test("shows the old and the new price of each changed item", () => {
    render(
      <ImportPreviewView
        keywordName="Dr. PONG"
        preview={importPreview({ priceChanges: [{ itemId: 1001, name: "Sunscreen", oldPrice: 399, newPrice: 359 }] })}
      />,
    );
    expect(screen.getByText(/Sunscreen/).closest("li")).toHaveTextContent("1001 Sunscreen ฿399.00 → ฿359.00");
  });

  test("an item without a known old price says so", () => {
    render(
      <ImportPreviewView
        keywordName="Dr. PONG"
        preview={importPreview({ priceChanges: [{ itemId: 1002, name: "Serum", oldPrice: null, newPrice: 590 }] })}
      />,
    );
    expect(screen.getByText(/Serum/).closest("li")).toHaveTextContent("ไม่ทราบราคา → ฿590.00");
  });

  test("lists what will be hidden, sent to review and the new groups", () => {
    render(
      <ImportPreviewView
        keywordName="Dr. PONG"
        preview={importPreview({
          toHide: [{ itemId: 2001, name: "Old cream" }],
          toReview: [{ itemId: 3001, name: "New toner" }],
          newTypes: ["Toner 100ml"],
          newRuleTypes: ["Calmmea B5 Aqua Gel"],
        })}
      />,
    );
    expect(screen.getByText("จะถูกซ่อน (ไม่อยู่ในไฟล์นี้) (1)")).toBeInTheDocument();
    expect(screen.getByText(/Old cream/).closest("li")).toHaveTextContent("2001 Old cream");
    expect(screen.getByText(/New toner/).closest("li")).toHaveTextContent("3001 New toner");
    expect(screen.getByText("Toner 100ml")).toBeInTheDocument();
    expect(screen.getByText("กลุ่มตามกฎใหม่ (1)")).toBeInTheDocument();
    expect(screen.getByText("Calmmea B5 Aqua Gel").tagName).toBe("LI");
  });

  test("opens sections of up to 20 lines and keeps longer or empty ones closed", () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ itemId: i, name: `item ${i}` }));
    render(<ImportPreviewView keywordName="Dr. PONG" preview={importPreview({ toHide: many, toReview: many.slice(0, 20) })} />);
    const section = (title: RegExp) => screen.getByText(title, { selector: "summary *" }).closest("details");
    expect(section(/^จะถูกซ่อน/)).not.toHaveAttribute("open");
    expect(section(/^จะรอตรวจ/)).toHaveAttribute("open");
    expect(section(/^กลุ่มใหม่/)).not.toHaveAttribute("open");
  });
});
