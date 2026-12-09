const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Offset of timeZone from UTC at the given instant, in ms (positive east of UTC).
function offsetAt(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now); // en-CA formats as YYYY-MM-DD
}

// Last millisecond of `date` in `timeZone`, as an ISO UTC instant (DST-safe: offset re-read at the result).
export function endOfDayUtc(date: string, timeZone: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const nextMidnightAsUtc = Date.UTC(y, m - 1, d + 1);
  let instant = nextMidnightAsUtc - offsetAt(nextMidnightAsUtc, timeZone);
  instant = nextMidnightAsUtc - offsetAt(instant, timeZone);
  return new Date(instant - 1).toISOString();
}

// Returns the cutoff when asOf is a past day in the user's time zone; null means "talk to me now".
export function resolveAsOf(asOf: string | null | undefined, timeZone: string | null | undefined, now = new Date()) {
  if (!asOf) return null;
  if (!DATE.test(asOf) || Number.isNaN(Date.parse(asOf))) throw new Error('asOf must be a date like 2026-12-09.');
  const tz = timeZone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
  } catch {
    throw new Error(`Unknown time zone: ${tz}`);
  }
  if (asOf >= todayIn(tz, now)) return null;
  return { date: asOf, cutoff: endOfDayUtc(asOf, tz) };
}
