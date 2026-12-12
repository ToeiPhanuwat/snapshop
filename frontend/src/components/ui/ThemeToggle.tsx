"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect } from "react";
import { applyTheme, storedTheme, toggleTheme } from "@/lib/theme";

/** Which icon shows is decided by CSS, so the server's HTML is right in both themes. */
export function ThemeToggle() {
  // React's development remount clears attributes on <html> that it does not manage; put the choice back.
  useLayoutEffect(() => applyTheme(storedTheme()), []);
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="เปลี่ยนธีมมืด/สว่าง"
      title="เปลี่ยนธีมมืด/สว่าง"
      className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 light:border-slate-200 light:bg-white light:text-slate-600 light:hover:bg-slate-100"
    >
      <Sun className="size-4 light:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 light:block" aria-hidden="true" />
    </button>
  );
}
