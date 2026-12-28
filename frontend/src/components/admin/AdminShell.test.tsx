import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { use } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AdminShell } from "./AdminShell";

const nav = vi.hoisted((): { pathname: string | Promise<string> } => ({ pathname: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => (typeof nav.pathname === "string" ? nav.pathname : use(nav.pathname)) }));

const menu = () => screen.getByRole("navigation", { name: "เมนูผู้ดูแล" });
const link = (name: string) => within(menu()).getByRole("link", { name });
// Which of the two buttons a visitor sees depends on the width of the screen (CSS).
const drawerButton = () => screen.getByRole("button", { name: "เปิดเมนู" });
const foldButton = () => screen.getByRole("button", { name: "ซ่อน/แสดงเมนู" });
const drawerIsOpen = () => drawerButton().getAttribute("aria-expanded") === "true";

beforeEach(() => {
  nav.pathname = "/admin";
});

describe("AdminShell", () => {
  test("shows the page with its name in the bar and marks only its menu item", () => {
    nav.pathname = "/admin/import";
    render(<AdminShell>page content</AdminShell>);
    expect(screen.getByRole("main")).toHaveTextContent("page content");
    expect(within(screen.getByRole("banner")).getByText("นำเข้าไฟล์")).toBeInTheDocument();
    expect(link("นำเข้าไฟล์")).toHaveAttribute("aria-current", "page");
    expect(link("ภาพรวม")).not.toHaveAttribute("aria-current");
  });

  test("on the page of one item the menu entry of its list stays marked", () => {
    nav.pathname = "/admin/products/1001";
    render(<AdminShell>x</AdminShell>);
    expect(within(screen.getByRole("banner")).getByText("สินค้า")).toBeInTheDocument();
    expect(link("สินค้า")).toHaveAttribute("aria-current", "page");
    expect(link("ภาพรวม")).not.toHaveAttribute("aria-current");
  });

  test("while the address is not known yet, as in a page made ahead of time, only the mark and the name wait", () => {
    nav.pathname = new Promise(() => {});
    render(<AdminShell>page content</AdminShell>);
    expect(screen.getByRole("main")).toHaveTextContent("page content");
    expect(link("สินค้า")).toHaveAttribute("href", "/admin/products");
    expect(link("สินค้า")).not.toHaveAttribute("aria-current");
    expect(drawerButton()).toBeInTheDocument();
  });

  test("shows after a menu entry how much waits on its page", () => {
    render(<AdminShell counts={{ "/admin/rule-groups": <span>12</span> }}>x</AdminShell>);
    expect(within(menu()).getByRole("link", { name: /^REVIEW กลุ่มตามกฎ\s*12$/ })).toHaveAttribute("href", "/admin/rule-groups");
    expect(link("REVIEW กลุ่มสินค้า")).toHaveAttribute("href", "/admin/item-review");
  });

  test("links to the shop and can switch the theme", () => {
    render(<AdminShell>x</AdminShell>);
    expect(link("ดูเว็บ user")).toHaveAttribute("href", "/");
    expect(link("ดูเว็บ user")).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" })).toBeInTheDocument();
  });

  test("on a wide screen the menu starts open, folds, and stays folded on the next page", async () => {
    const { rerender } = render(<AdminShell>x</AdminShell>);
    expect(foldButton()).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(foldButton().getAttribute("aria-controls")!)).toContainElement(menu());
    await userEvent.click(foldButton());
    expect(foldButton()).toHaveAttribute("aria-expanded", "false");

    nav.pathname = "/admin/types";
    rerender(<AdminShell>y</AdminShell>);
    expect(foldButton()).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(foldButton());
    expect(foldButton()).toHaveAttribute("aria-expanded", "true");
  });

  test("on a phone the menu starts closed and closes with the button, the backdrop or Escape", async () => {
    render(<AdminShell>x</AdminShell>);
    expect(drawerIsOpen()).toBe(false);
    expect(screen.queryByTestId("menu-backdrop")).toBeNull();

    const waysToClose = [
      () => userEvent.click(screen.getByRole("button", { name: "ปิดเมนู" })),
      () => userEvent.click(screen.getByTestId("menu-backdrop")),
      () => userEvent.keyboard("{Escape}"),
    ];
    for (const close of waysToClose) {
      await userEvent.click(drawerButton());
      expect(drawerIsOpen()).toBe(true);
      await close();
      expect(drawerIsOpen()).toBe(false);
    }
  });

  test("another key leaves the phone's menu open", async () => {
    render(<AdminShell>x</AdminShell>);
    await userEvent.click(drawerButton());
    await userEvent.keyboard("a");
    expect(drawerIsOpen()).toBe(true);
  });

  test("choosing a page closes the phone's menu and leaves the wide screen's as it was", async () => {
    render(<AdminShell>x</AdminShell>);
    await userEvent.click(drawerButton());
    link("สินค้า").addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link("สินค้า"));
    expect(drawerIsOpen()).toBe(false);
    expect(foldButton()).toHaveAttribute("aria-expanded", "true");
  });
});
