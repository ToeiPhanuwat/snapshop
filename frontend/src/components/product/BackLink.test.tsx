import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { rememberList } from "@/lib/listReturn";
import { BackLink } from "./BackLink";
import { CompareLink } from "./CompareLink";

const back = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));

const backLink = () => screen.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" });

/** fireEvent returns false when the click's own navigation was called off. */
const followed = (options?: object) => fireEvent.click(backLink(), options);

/** The browser's history list, with the page shown now as its last entry. */
function historyIs(...paths: string[]) {
  vi.stubGlobal("navigation", {
    currentEntry: { index: paths.length - 1 },
    entries: () => paths.map((path) => ({ url: `http://localhost:3000${path}` })),
  });
}

function openFrom(list: string) {
  window.history.pushState(null, "", list);
  const view = render(
    <CompareLink code="PT000001" className="c">
      เปิด
    </CompareLink>,
  );
  fireEvent.click(screen.getByRole("link", { name: "เปิด" }));
  view.unmount();
}

beforeEach(() => {
  back.mockReset();
  rememberList(null);
});

afterEach(() => vi.unstubAllGlobals());

describe("BackLink", () => {
  test("steps back, keeping the filters and the position, when the entry before this one is the list", () => {
    historyIs("/?offers=2", "/types/PT000001");
    render(<BackLink />);
    expect(followed()).toBe(false);
    expect(back).toHaveBeenCalledOnce();
  });

  test.each([
    ["this is the first entry", ["/types/PT000001"]],
    ["the entry before is another page", ["/", "/types/PT000002", "/types/PT000001"]],
  ])("never steps back when %s, even after a card was clicked", (_, paths) => {
    openFrom("/?offers=2");
    historyIs(...paths);
    render(<BackLink />);
    followed();
    expect(back).not.toHaveBeenCalled();
    expect(backLink()).toHaveAttribute("href", "/?offers=2");
  });

  test("goes to the home page when opened directly", () => {
    historyIs("/types/PT000001");
    render(<BackLink />);
    expect(backLink()).toHaveAttribute("href", "/");
  });

  test("in a browser that does not show its history, links to the list as it was left", () => {
    openFrom("/?offers=2&page=3");
    vi.stubGlobal("navigation", undefined);
    render(<BackLink />);
    expect(backLink()).toHaveAttribute("href", "/?offers=2&page=3");
    followed();
    expect(back).not.toHaveBeenCalled();
  });

  test("leaves a click that asks for a new tab alone", () => {
    historyIs("/", "/types/PT000001");
    render(<BackLink />);
    followed({ ctrlKey: true });
    followed({ metaKey: true });
    followed({ shiftKey: true });
    expect(back).not.toHaveBeenCalled();
  });
});
