import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { startTransition } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NO_PRODUCT_FILTERS } from "@/lib/productFilters";
import { deferred } from "@/test/fixtures";
import { ProductFilterBar } from "./ProductFilterBar";

const push = vi.fn<(href: string, options: { scroll: boolean }) => void>();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const searchButton = () => screen.getByRole("button", { name: "ค้นหา" });
const clearButton = () => screen.getByRole("button", { name: "ล้างค่าการค้นหา" });
const params = () => Object.fromEntries(new URL(push.mock.lastCall![0], "http://x").searchParams);

beforeEach(() => {
  push.mockReset();
});

describe("ProductFilterBar", () => {
  test("searches each field on its own, from the first page, keeping status and page size", async () => {
    render(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, status: "OK", page: 3, size: 50 }} />);
    await userEvent.type(field("ชื่อสินค้า"), "lip mask");
    await userEvent.type(field("รหัสสินค้า"), " 42 ");
    await userEvent.type(field("รหัสกลุ่ม"), "pt000113");
    await userEvent.type(field("ร้านค้า"), "korat");
    await userEvent.selectOptions(field("ประเภทร้าน"), "Mall");
    expect(push).not.toHaveBeenCalled();

    await userEvent.click(searchButton());
    expect(push).toHaveBeenCalledTimes(1);
    expect(params()).toEqual({
      name: "lip mask",
      itemId: "42",
      typeCode: "PT000113",
      shop: "korat",
      shopType: "MALL",
      status: "OK",
      size: "50",
    });
  });

  test("does not search for something that cannot be an item id", async () => {
    render(<ProductFilterBar filters={NO_PRODUCT_FILTERS} />);
    await userEvent.type(field("รหัสสินค้า"), "PT000113");
    await userEvent.click(searchButton());
    expect(field("รหัสสินค้า")).toBeInvalid();
    expect(push).not.toHaveBeenCalled();
  });

  test("shows the filters of the address, also after following a link to other ones", () => {
    const { rerender } = render(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, name: "sun" }} />);
    expect(field("ชื่อสินค้า")).toHaveValue("sun");
    rerender(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, typeCode: "PT000007" }} />);
    expect(field("ชื่อสินค้า")).toHaveValue("");
    expect(field("รหัสกลุ่ม")).toHaveValue("PT000007");
  });

  test("keeps what is being typed when only the status or the page changes", async () => {
    const { rerender } = render(<ProductFilterBar filters={NO_PRODUCT_FILTERS} />);
    await userEvent.type(field("ร้านค้า"), "kor");
    rerender(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, status: "OK", page: 1 }} />);
    expect(field("ร้านค้า")).toHaveValue("kor");
  });

  test("clearing empties every field and the status, but keeps the page size", async () => {
    render(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, name: "sun", shopType: "MALL", status: "OK", page: 2, size: 50 }} />);
    await userEvent.click(clearButton());
    expect(push).toHaveBeenCalledWith("/admin/products?size=50", { scroll: false });
    expect(field("ชื่อสินค้า")).toHaveValue("");
    expect(field("ประเภทร้าน")).toHaveValue("");
  });

  test("offers clearing only when there is something to clear", async () => {
    const { rerender } = render(<ProductFilterBar filters={NO_PRODUCT_FILTERS} />);
    expect(clearButton()).toBeDisabled();
    await userEvent.type(field("ร้านค้า"), "k");
    expect(clearButton()).toBeEnabled();
    await userEvent.clear(field("ร้านค้า"));
    rerender(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, status: "OK" }} />);
    expect(clearButton()).toBeEnabled();
  });

  test("neither button can be pressed again until the list has arrived", async () => {
    const list = deferred<void>();
    // the router keeps the transition open until the new page is there
    push.mockImplementation(() => startTransition(() => list.promise));
    render(<ProductFilterBar filters={{ ...NO_PRODUCT_FILTERS, name: "sun" }} />);
    await act(async () => fireEvent.click(searchButton()));
    expect(searchButton()).toBeDisabled();
    expect(clearButton()).toBeDisabled();
    await act(async () => list.resolve());
    expect(searchButton()).toBeEnabled();
  });
});
