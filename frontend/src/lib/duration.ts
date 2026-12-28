const clock = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

/** The time of day, for something that happens today. */
export function formatClock(iso: string): string {
  return clock.format(new Date(iso));
}

/** Whole minutes from one moment to a later one; 0 when it has passed. */
export function minutesBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
}

export function formatDuration(minutes: number): string {
  if (minutes < 1) {
    return "ไม่ถึง 1 นาที";
  }
  if (minutes < 60) {
    return `${minutes} นาที`;
  }
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} ชม.${rest ? ` ${rest} นาที` : ""}`;
}
