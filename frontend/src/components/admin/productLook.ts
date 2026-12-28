// Looks of the admin's item and group lists, in both themes.

import { CircleCheck, CircleOff, Clock, Eye, EyeOff, FlaskConical, GitMerge, Globe, History, PackageX, type LucideIcon } from "lucide-react";
import type { RuleGroupStatus } from "@/lib/ruleGroupFilters";
import type { AdminProductStatus, AdminTypeStatus, ShopType, TypeKind } from "@/types/api";

export const panel = "rounded-2xl border border-slate-800 bg-slate-900 light:border-slate-200 light:bg-white light:shadow-sm";
export const pill = "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium";
export const codeChip =
  "rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-orange-400 hover:underline light:bg-slate-100 light:text-orange-700";
export const mutedText = "text-slate-400 light:text-slate-500";
/** The heading of a part of a page. */
export const partHeading = "text-sm font-semibold";
export const dividedRows = "divide-y divide-slate-800 light:divide-slate-100";
export const hoveredRow = "transition-colors hover:bg-slate-800/40 light:hover:bg-orange-50/40";
export const smallLink = "inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:underline light:text-orange-700";
export const outlineButton =
  "cursor-pointer rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:cursor-default disabled:opacity-40 light:border-slate-200 light:text-slate-600 light:hover:bg-slate-100";
export const primaryButton =
  "cursor-pointer bg-orange-500 font-medium text-white hover:bg-orange-600 disabled:cursor-default disabled:opacity-50";
export const inputBox =
  "rounded-xl border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-orange-500 focus:outline-none light:border-slate-200 light:bg-slate-50 light:text-slate-800 light:placeholder:text-slate-400";
export const rowIcon =
  "inline-flex cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-orange-400 disabled:pointer-events-none disabled:opacity-40 light:text-slate-500 light:hover:bg-orange-50 light:hover:text-orange-600";

export const TONE = {
  emerald: "border-emerald-500/30 bg-emerald-500/15 text-emerald-400 light:border-emerald-200 light:bg-emerald-50 light:text-emerald-700",
  sky: "border-sky-500/30 bg-sky-500/15 text-sky-400 light:border-sky-200 light:bg-sky-50 light:text-sky-700",
  amber: "border-amber-500/30 bg-amber-500/15 text-amber-400 light:border-amber-200 light:bg-amber-50 light:text-amber-700",
  violet: "border-violet-500/30 bg-violet-500/15 text-violet-400 light:border-violet-200 light:bg-violet-50 light:text-violet-700",
  rose: "border-rose-500/30 bg-rose-500/15 text-rose-400 light:border-rose-200 light:bg-rose-50 light:text-rose-700",
  orange: "border-orange-500/30 bg-orange-500/15 text-orange-400 light:border-orange-200 light:bg-orange-50 light:text-orange-700",
  slate: "border-slate-600 bg-slate-800 text-slate-300 light:border-slate-200 light:bg-slate-100 light:text-slate-600",
} as const;

/** Colour and icon of each status, in the order of the cards. */
export const STATUS_LOOK: Record<AdminProductStatus, { tone: keyof typeof TONE; icon: LucideIcon }> = {
  OK: { tone: "emerald", icon: CircleCheck },
  NOT_IN_LATEST: { tone: "sky", icon: History },
  REVIEW: { tone: "amber", icon: Eye },
  PRICE_PENDING: { tone: "violet", icon: Clock },
  OUT_OF_STOCK: { tone: "rose", icon: PackageX },
  TEST: { tone: "slate", icon: FlaskConical },
  DISCONTINUED: { tone: "slate", icon: CircleOff },
};

/** Colour and icon of each group status, in the order of the cards. */
export const TYPE_STATUS_LOOK: Record<AdminTypeStatus, { tone: keyof typeof TONE; icon: LucideIcon }> = {
  ON_SITE: { tone: "emerald", icon: Globe },
  HIDDEN: { tone: "slate", icon: EyeOff },
  MERGED: { tone: "violet", icon: GitMerge },
};

/** Colour and icon of each review status, in the order of the cards. */
export const RULE_GROUP_STATUS_LOOK: Record<RuleGroupStatus, { tone: keyof typeof TONE; icon: LucideIcon }> = {
  WAITING: { tone: "amber", icon: Eye },
  MERGEABLE: { tone: "violet", icon: GitMerge },
};

export const KIND_TONE: Record<TypeKind, keyof typeof TONE> = { NAME: "sky", RULE: "orange" };

export const SHOP_TONE: Record<ShopType, keyof typeof TONE> = { MALL: "rose", PREFERRED: "orange", REGULAR: "slate" };
