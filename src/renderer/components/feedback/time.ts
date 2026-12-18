/** Time helpers shared by feedback + inspector (and the shell's status strip). */

const MIN = 60_000;
const HOUR = 60 * MIN;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function startOfYesterday(now: number): number {
  const d = new Date(startOfDay(now));
  d.setDate(d.getDate() - 1);
  return d.getTime();
}

/** "14:32" in the user's locale. */
export function formatClock(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** "18 Dec 2026" style date in the user's locale (year omitted for the current year). */
export function formatDate(ms: number, now: number = Date.now()): string {
  const d = new Date(ms);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
  });
}

/** "Today" / "Yesterday" / locale date — for day group headings. */
export function dayLabel(ms: number, now: number = Date.now()): string {
  const today = startOfDay(now);
  const day = startOfDay(ms);
  if (day === today) return "Today";
  if (day === startOfYesterday(now)) return "Yesterday";
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: new Date(ms).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
}

/** Stable key for grouping by calendar day. */
export function dayKey(ms: number): number {
  return startOfDay(ms);
}

/**
 * Human relative time: "just now", "3 min ago", "2 h ago", "yesterday 14:32",
 * otherwise a locale date.
 */
export function relativeTime(ms: number, now: number = Date.now()): string {
  const diff = now - ms;
  if (diff < MIN) return "just now";
  if (diff < HOUR) return `${Math.floor(diff / MIN)} min ago`;
  const today = startOfDay(now);
  if (ms >= today) return `${Math.floor(diff / HOUR)} h ago`;
  if (ms >= startOfYesterday(now)) return `yesterday ${formatClock(ms)}`;
  return formatDate(ms, now);
}
