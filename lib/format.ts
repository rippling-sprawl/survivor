/**
 * Dates are shown in US Eastern regardless of where someone opens the page: the episode airs at a
 * single wall-clock time and a deadline that shifts by timezone would be a support headache.
 */
const ET = 'America/New_York';

/** "Oct 07, '26" — the one date style used across the site. */
function shortDate(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: '2-digit', timeZone })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return `${parts.month} ${parts.day}, '${parts.year}`;
}

export function formatDeadline(iso: string | null): string | null {
  return formatTimestamp(iso);
}

/** "Wed, Dec 09, '26, 7:42 PM EST" — any instant, e.g. when picks were last saved. */
export function formatTimestamp(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: ET }).format(date);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: ET,
    timeZoneName: 'short',
  }).format(date);
  return `${weekday}, ${shortDate(date, ET)}, ${time}`;
}

const WEEKDAYS: Record<string, string> = {
  Sun: 'Sun.',
  Mon: 'Mon.',
  Tue: 'Tues.',
  Wed: 'Wed.',
  Thu: 'Thurs.',
  Fri: 'Fri.',
  Sat: 'Sat.',
};

/** "Tues. 8:30pm" — for timestamps within the current episode's week, where the date and ET go without saying. */
export function formatWeekdayTime(iso: string | null): string | null {
  if (!iso) return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: ET })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return `${WEEKDAYS[parts.weekday] ?? parts.weekday} ${parts.hour}:${parts.minute}${parts.dayPeriod.toLowerCase()}`;
}

export function formatAirDate(date: string | null): string | null {
  if (!date) return null;
  // Date-only values must not be shifted by the viewer's offset, so parse as UTC noon.
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return shortDate(parsed, 'UTC');
}

/**
 * The instant a given air date's picks close, as UTC.
 *
 * Naively appending a fixed "-04:00" would be right in summer and an hour wrong from the first
 * Sunday in November — mid-season for a fall Survivor — so the zone's real offset for that
 * particular date is measured rather than assumed.
 */
export function easternEveningUtc(airDate: string, hour = 20): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(airDate)) return null;

  const naive = new Date(`${airDate}T${String(hour).padStart(2, '0')}:00:00Z`);
  if (Number.isNaN(naive.getTime())) return null;

  // How far America/New_York was from UTC at that moment, in milliseconds.
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ET,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(naive)
      .map((part) => [part.type, part.value]),
  ) as Record<string, string>;

  const asIfUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );

  return new Date(naive.getTime() + (naive.getTime() - asIfUtc)).toISOString();
}
