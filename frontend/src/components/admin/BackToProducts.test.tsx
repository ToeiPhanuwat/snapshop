import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BackLink } from "@/components/product/BackLink";
import { rememberList } from "@/lib/listReturn";
import { BackToProducts } from "./BackToProducts";
import { ItemLink } from "./ItemLink";

const back = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));

const backLink = () => screen.getByRole("link", { name: "กลับไปตารางสินค้า" });

/** The browser's history list, with the page shown now as its last entry. */
function historyIs(...paths: string[]) {
  vi.stubGlobal("navigation", {
    currentEntry: { index: paths.length - 1 },
    entries: () => paths.map((path) => ({ url: `http://localhost:3000${path}` })),
  });
}

function openFrom(list: string) {
  window.history.pushState(null, "", list);
  const view = render(<ItemLink itemId={1001} />);
  fireEvent.click(screen.getByRole("link", { name: "1001" }));
  view.unmount();
}

beforeEach(() => {
  back.mockReset();
  rememberList(null);
  rememberList(null, "/admin/products");
});

afterEach(() => vi.unstubAllGlobals());

describe("BackToProducts", () => {
  test("steps back to the list as it was filtered", () => {
    historyIs("/admin/products?shop=beta", "/admin/products/1001");
    render(<BackToProducts />);
    expect(fireEvent.click(backLink())).toBe(false);
    expect(back).toHaveBeenCalledOnce();
  });

  test("opens the list without filters when the page was opened by its address", () => {
    historyIs("/admin/products/1001");
    render(<BackToProducts />);
    fireEvent.click(backLink());
    expect(back).not.toHaveBeenCalled();
    expect(backLink()).toHaveAttribute("href", "/admin/products");
  });

  test("remembers the filters for a browser that does not show its history", () => {
    openFrom("/admin/products?shop=beta");
    render(<BackToProducts />);
    expect(backLink()).toHaveAttribute("href", "/admin/products?shop=beta");
  });

  test("the admin's list is not where a shopper goes back to", () => {
    openFrom("/admin/products?shop=beta");
    historyIs("/admin/products?shop=beta", "/types/PT000001");
    render(<BackLink />);
    const shopperLink = screen.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" });
    fireEvent.click(shopperLink);
    expect(back).not.toHaveBeenCalled();
    expect(shopperLink).toHaveAttribute("href", "/");
  });
});
