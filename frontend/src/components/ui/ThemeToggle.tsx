"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect } from "react";
import { applyTheme, storedTheme, toggleTheme } from "@/lib/theme";
import { headerButton } from "./styles";

/** Which icon shows is decided by CSS, so the server's HTML is right in both themes. */
export function ThemeToggle({ className = `${headerButton} cursor-pointer` }: { className?: string }) {
  // React's development remount clears attributes on <html> that it does not manage; put the choice back.
  useLayoutEffect(() => applyTheme(storedTheme()), []);
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="เปลี่ยนธีมมืด/สว่าง"
      title="เปลี่ยนธีมมืด/สว่าง"
      className={className}
    >
      <Sun className="size-4 light:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 light:block" aria-hidden="true" />
    </button>
  );
}
