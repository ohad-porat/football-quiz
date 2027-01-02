export function formatSeasonLabel(year: number): string {
  const next = String(year + 1).slice(-2);
  return `${year}/${next}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `20 Oct` and `2024`, or null when there is no date. */
export function shortDateParts(kickoffUtc: string | null): { day: string; year: string } | null {
  const [year, month, day] = (kickoffUtc ?? '').slice(0, 10).split('-').map(Number);
  const name = MONTHS[(month ?? 0) - 1];
  return year && day && name ? { day: `${day} ${name}`, year: String(year) } : null;
}

/** `20 Oct 2024` */
export function formatShortDate(kickoffUtc: string | null): string {
  const parts = shortDateParts(kickoffUtc);
  return parts ? `${parts.day} ${parts.year}` : 'Date TBC';
}

/** `1 Jan 2027`, in the phone's own time zone. */
export function formatPlayedDate(epochMs: number): string {
  const date = new Date(epochMs);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `Arsenal v Chelsea 2–1`, or without the score when it is unknown. */
export function formatMatchTitle(match: {
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
}): string {
  const teams = `${match.homeClubName} v ${match.awayClubName}`;
  return match.homeGoals !== null && match.awayGoals !== null
    ? `${teams} ${match.homeGoals}–${match.awayGoals}`
    : teams;
}
