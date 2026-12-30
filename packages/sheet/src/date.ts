/** `2026-11-09T14:21:47Z` → `2026.11.09` (UTC calendar date, no time zone conversion). Anything else → ''. */
export function formatDay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[1]}.${match[2]}.${match[3]}` : '';
}
