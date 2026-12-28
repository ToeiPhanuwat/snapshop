"use client";

import { ExternalLink, Menu, X, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ADMIN_MENU, menuItemOf, type AdminMenuItem } from "@/lib/adminMenu";

const SIDEBAR_ID = "admin-sidebar";

const surface = "border-slate-800 bg-slate-900 light:border-slate-200 light:bg-white";
const barButton = "cursor-pointer rounded-lg p-2 transition-colors hover:bg-slate-800 light:hover:bg-slate-100";
const menuButton = `${barButton} -ml-2 text-slate-300 light:text-slate-600`;

/**
 * The frame of every admin page: the menu at the side and the bar on top. A wide screen folds the menu away; a
 * narrow one slides it over the page. Each has its own button and state, and CSS shows the one that fits.
 *
 * Next.js makes the frame ahead of time, when the address of a page with an id in it is not known. What depends on
 * the address is therefore in a Suspense of its own; without that the build fails.
 *
 * @param counts how much waits on a page, by its address; shown after its menu entry
 */
export function AdminShell({ counts = {}, children }: { counts?: Record<string, React.ReactNode>; children: React.ReactNode }) {
  const [folded, setFolded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="flex min-h-screen flex-1" onKeyDown={(event) => (event.key === "Escape" ? closeDrawer() : undefined)}>
      {drawerOpen ? (
        <div data-testid="menu-backdrop" onClick={closeDrawer} className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden" />
      ) : null}

      <aside
        id={SIDEBAR_ID}
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-hidden border-r transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${surface} ${
          drawerOpen ? "" : "invisible -translate-x-full"
        } ${folded ? "lg:invisible lg:w-0 lg:border-r-0" : "lg:visible"}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-6 light:border-slate-100">
          <Link href="/admin" onClick={closeDrawer} className="flex items-center gap-2.5 whitespace-nowrap">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Zap className="size-4" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white light:text-slate-900">
              Curated <span className="text-indigo-400 light:text-indigo-600">Picks</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="ปิดเมนู"
            className="cursor-pointer text-slate-400 hover:text-slate-200 lg:hidden light:hover:text-slate-600"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="เมนูผู้ดูแล" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          <Suspense fallback={<PageLinks counts={counts} onChoose={closeDrawer} />}>
            <MarkedPageLinks counts={counts} onChoose={closeDrawer} />
          </Suspense>
          <MenuGroup title="เว็บไซต์">
            <MenuLink href="/" label="ดูเว็บ user" icon={ExternalLink} active={false} onChoose={closeDrawer} />
          </MenuGroup>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`flex h-16 shrink-0 items-center justify-between gap-3 border-b px-4 lg:px-8 ${surface}`}>
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="เปิดเมนู"
              aria-expanded={drawerOpen}
              aria-controls={SIDEBAR_ID}
              className={`${menuButton} lg:hidden`}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setFolded(!folded)}
              aria-label="ซ่อน/แสดงเมนู"
              title="ซ่อน/แสดงเมนู"
              aria-expanded={!folded}
              aria-controls={SIDEBAR_ID}
              className={`${menuButton} hidden lg:block`}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <p className="truncate text-lg font-semibold text-white light:text-slate-800">
              <Suspense>
                <PageName />
              </Suspense>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle className={`${barButton} text-amber-400 light:text-slate-500`} />
            <div className="mx-1 hidden h-6 w-px bg-slate-700 sm:block light:bg-slate-200" />
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-medium text-white ring-2 ring-indigo-500/20"
              >
                AD
              </span>
              <span className="hidden text-sm font-medium text-white sm:block light:text-slate-900">Admin</span>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function PageName() {
  return menuItemOf(usePathname())?.label;
}

type PageLinksProps = { counts: Record<string, React.ReactNode>; onChoose: () => void };

function MarkedPageLinks(props: PageLinksProps) {
  return <PageLinks {...props} current={menuItemOf(usePathname())} />;
}

function PageLinks({ counts, onChoose, current }: PageLinksProps & { current?: AdminMenuItem }) {
  return ADMIN_MENU.map((group) => (
    <MenuGroup key={group.title} title={group.title}>
      {group.items.map((item) => (
        <MenuLink key={item.href} {...item} count={counts[item.href]} active={item === current} onChoose={onChoose} />
      ))}
    </MenuGroup>
  ));
}

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 light:text-slate-400">
        {title}
      </p>
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function MenuLink({
  href,
  label,
  icon: Icon,
  count,
  active,
  onChoose,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: React.ReactNode;
  active: boolean;
  onChoose: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onChoose}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition-colors ${
          active
            ? "bg-indigo-500/10 font-medium text-indigo-400 light:bg-indigo-50 light:text-indigo-700"
            : "text-slate-300 hover:bg-slate-800 hover:text-white light:text-slate-600 light:hover:bg-slate-50 light:hover:text-slate-900"
        }`}
      >
        <Icon className={`size-4 shrink-0 ${active ? "" : "text-slate-500 light:text-slate-400"}`} aria-hidden="true" />
        <span>{label}</span>
        {count}
      </Link>
    </li>
  );
}
