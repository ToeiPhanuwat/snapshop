// The filters of the feed page's history. This is the one place that reads and writes them.

import type { FeedState } from "@/types/api";
import { choiceParam, listHref, pageParams, type AddressParams } from "./listAddress";

export const FEED_HISTORY_LABEL = { checks: "เช็คข้อมูล", loads: "โหลดไฟล์" };

export type FeedHistoryKind = keyof typeof FEED_HISTORY_LABEL;

export interface FeedHistoryFilters {
  kind: FeedHistoryKind;
  /** Counted from 0, as the backend does. */
  page: number;
  size: number;
}

/** Without a kind in the address it is the one of the job that was started last: the one the admin just asked for. */
export function parseFeedHistoryFilters(params: AddressParams, state: FeedState): FeedHistoryFilters {
  return { kind: choiceParam(params, "kind", FEED_HISTORY_LABEL) || startedLast(state), ...pageParams(params) };
}

function startedLast({ lastLoad, checks: [lastCheck] }: FeedState): FeedHistoryKind {
  if (!lastLoad) {
    return "checks";
  }
  return !lastCheck || Date.parse(lastLoad.startedAt) > Date.parse(lastCheck.startedAt) ? "loads" : "checks";
}

export function feedHistoryHref({ kind, page, size }: FeedHistoryFilters): string {
  return listHref("/admin/feed", { kind }, { page, size });
}
