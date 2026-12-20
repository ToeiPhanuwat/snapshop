import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { deferred, MISSING_IMAGES } from "@/test/fixtures";
import { MissingImageExport } from "./MissingImageExport";

const writeText = vi.fn<(text: string) => Promise<void>>();
const json = () => screen.getByTestId("json").textContent;
const numbers = () => screen.getAllByRole("definition").map((dd) => dd.textContent);
const downloadButton = () => screen.getByRole("button", { name: /^ดาวน์โหลดไฟล์ JSON/ });
const copyButton = () => screen.getByRole("button", { name: "คัดลอก" });
const choose = (code: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: "แบรนด์สินค้า (Brand)" }), { target: { value: code } });

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("MissingImageExport", () => {
  test("starts with every brand, its counts and an easy to read preview", () => {
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["ทุกแบรนด์", "Dr. PONG", "Eucerin"]);
    expect(numbers()).toEqual(["1,248", "3", "99.7%"]);
    expect(json()).toBe('[\n  "41980403989",\n  "54019453575",\n  "55"\n]');
    expect(downloadButton()).toHaveTextContent("ดาวน์โหลดไฟล์ JSON (3 รายการ)");
  });

  test("choosing a brand changes the counts, the preview and the button", () => {
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    choose("EUCERIN");
    expect(numbers()).toEqual(["3", "1", "66.6%"]);
    expect(json()).toBe('[\n  "55"\n]');
    expect(downloadButton()).toHaveTextContent("(1 รายการ)");
    fireEvent.click(screen.getByRole("checkbox", { name: /Pretty Print/ }));
    expect(json()).toBe('["55"]');
  });

  test("has no filter for items on sale", () => {
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  });

  test("downloads exactly what the preview shows and says so for a moment", async () => {
    let saved: { name: string; blob: Blob } | undefined;
    let blob!: Blob;
    vi.stubGlobal("URL", {
      createObjectURL: (b: Blob) => {
        blob = b;
        return "blob:1";
      },
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved = { name: this.download, blob };
    });
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    fireEvent.click(downloadButton());

    expect(saved?.name).toBe("missing-images-by-brand.json");
    expect(saved?.blob.type).toContain("application/json");
    vi.useRealTimers();
    expect(await saved!.blob.text()).toBe(json());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
    expect(screen.getByRole("status")).toHaveTextContent("ดาวน์โหลด missing-images-by-brand.json เรียบร้อยแล้ว");
  });

  test("copies the JSON with both buttons off meanwhile; the message goes away by itself", async () => {
    const done = deferred<void>();
    writeText.mockReturnValue(done.promise);
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    fireEvent.click(copyButton());
    expect(writeText).toHaveBeenCalledWith(json());
    expect(copyButton()).toBeDisabled();
    expect(downloadButton()).toBeDisabled();

    await act(async () => done.resolve());
    expect(copyButton()).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("คัดลอก JSON เรียบร้อยแล้ว");
    act(() => vi.advanceTimersByTime(2499));
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  test("a second message stays for its full time", async () => {
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    await act(async () => fireEvent.click(copyButton()));
    act(() => vi.advanceTimersByTime(2000));
    await act(async () => fireEvent.click(copyButton()));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  });

  test("a browser that refuses to copy points to the download", async () => {
    writeText.mockRejectedValue(new DOMException("denied"));
    render(<MissingImageExport brands={MISSING_IMAGES} />);
    await act(async () => fireEvent.click(copyButton()));
    expect(screen.getByRole("status")).toHaveTextContent("คัดลอกไม่ได้ ใช้ปุ่มดาวน์โหลดแทน");
    expect(copyButton()).toBeEnabled();
  });

  test("with nothing missing there is nothing to export", () => {
    render(<MissingImageExport brands={[{ code: "A", name: "A", totalCount: 0, missingItemIds: [] }]} />);
    expect(numbers()).toEqual(["0", "0", "–"]);
    expect(json()).toBe("[]");
    expect(downloadButton()).toBeDisabled();
    expect(copyButton()).toBeDisabled();
  });
});
