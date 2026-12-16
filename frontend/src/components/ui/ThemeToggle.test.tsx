import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { THEME_SCRIPT } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

const theme = () => document.documentElement.dataset.theme;
const button = () => screen.getByRole("button", { name: "เปลี่ยนธีมมืด/สว่าง" });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("ThemeToggle", () => {
  test("starts dark and switches between the themes, remembering the choice", async () => {
    render(<ThemeToggle />);
    expect(theme()).toBe("dark");

    await userEvent.click(button());
    expect(theme()).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");

    await userEvent.click(button());
    expect(theme()).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  test("applies the remembered choice when it appears", () => {
    localStorage.setItem("theme", "light");
    render(<ThemeToggle />);
    expect(theme()).toBe("light");
  });

  test("still switches when the browser refuses storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<ThemeToggle />);
    expect(theme()).toBe("dark");
    await userEvent.click(button());
    expect(theme()).toBe("light");
  });
});

describe("THEME_SCRIPT", () => {
  const run = () => new Function(THEME_SCRIPT)();

  test("sets light before the page is painted only for a visitor who chose it", () => {
    run();
    expect(theme()).toBeUndefined();

    localStorage.setItem("theme", "light");
    run();
    expect(theme()).toBe("light");
  });
});
