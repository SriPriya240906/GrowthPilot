import { SAMPLE_NOW } from "@/data/workspace";

/** Business-local timezone. Fixed so server and browser render identical strings. */
export const BUSINESS_TZ = "America/Los_Angeles";

const dateTimeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TZ,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TZ,
  month: "short",
  day: "numeric",
  year: "numeric",
});
const shortDateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: BUSINESS_TZ,
  weekday: "short",
  month: "short",
  day: "numeric",
});

export function formatDateTime(iso: string) {
  return dateTimeFmt.format(new Date(iso));
}

export function formatDate(iso: string) {
  // Plain YYYY-MM-DD dates are calendar dates, not instants.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  return dateFmt.format(d);
}

export function formatShortDate(iso: string) {
  return shortDateFmt.format(new Date(iso));
}

/**
 * Relative time against the current clock (or an explicit reference ISO timestamp).
 */
export function timeAgo(iso: string, now?: string) {
  if (!iso) return "Never";
  const targetMs = new Date(iso).getTime();
  if (!Number.isFinite(targetMs) || targetMs <= 0) return "Never";
  const nowMs = now ? new Date(now).getTime() : Date.now();
  const diffSec = Math.round((nowMs - targetMs) / 1000);
  if (diffSec < 60) return "Just now";
  const min = Math.round(diffSec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatCompact(n: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
