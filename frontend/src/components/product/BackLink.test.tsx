import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { BackLink } from "./BackLink";
import { CompareLink } from "./CompareLink";

const back = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));

const backLink = () => screen.getByRole("link", { name: "กลับไปสินค้าทั้งหมด" });

/** fireEvent returns false when the click's own navigation was called off. */
const followed = (options?: object) => fireEvent.click(backLink(), options);

function openFromList(code: string) {
  const view = render(<CompareLink code={code} className="c">เปิด</CompareLink>);
  fireEvent.click(screen.getByRole("link", { name: "เปิด" }));
  view.unmount();
}

beforeEach(() => back.mockReset());

describe("BackLink", () => {
  test("goes to the home page when the page was opened directly", () => {
    render(<BackLink code="PT000001" />);
    expect(backLink()).toHaveAttribute("href", "/");
    followed();
    expect(back).not.toHaveBeenCalled();
  });

  test("steps back, keeping the filters, when the page was opened from the list", () => {
    openFromList("PT000002");
    render(<BackLink code="PT000002" />);
    expect(followed()).toBe(false);
    expect(back).toHaveBeenCalledOnce();
  });

  test("leaves a click that asks for a new tab alone", () => {
    openFromList("PT000003");
    render(<BackLink code="PT000003" />);
    followed({ ctrlKey: true });
    followed({ metaKey: true });
    followed({ shiftKey: true });
    expect(back).not.toHaveBeenCalled();
  });

  test("an offer card opened in a new tab does not count as opened here", () => {
    render(<CompareLink code="PT000004" className="c">เปิด</CompareLink>);
    fireEvent.click(screen.getByRole("link", { name: "เปิด" }), { ctrlKey: true });
    render(<BackLink code="PT000004" />);
    followed();
    expect(back).not.toHaveBeenCalled();
  });
});
