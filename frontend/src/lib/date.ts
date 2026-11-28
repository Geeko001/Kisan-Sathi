/**
 * Local (not UTC) calendar date as `YYYY-MM-DD`.
 * Farmers enter/see dates in their local timezone; `toISOString()` would
 * roll over to the previous/next day near midnight (e.g. India is UTC+5:30).
 */
export function todayLocal(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Human-readable local date/time for hi-IN, honest fallback for bad input. */
export function formatLocal(iso: string | null | undefined, locale = 'hi-IN'): string {
  if (!iso) return '—';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '—';
  return t.toLocaleString(locale);
}
