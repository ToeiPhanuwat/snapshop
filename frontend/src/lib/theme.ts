// The home page's theme. Dark is the default; the visitor's choice is kept in the browser and applied to
// <html data-theme>, which the `light:` classes read (see globals.css).

export type Theme = "dark" | "light";

const KEY = "theme";

/** The stored choice; dark when there is none or the browser refuses storage. */
export function storedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function toggleTheme(): void {
  const next: Theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // no storage: the choice lasts until the page is reloaded
  }
}

/** Runs in <head>, before the first paint, so a visitor who chose light never sees a dark flash. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;
