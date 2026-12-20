export function formatSeasonLabel(year: number): string {
  const next = String(year + 1).slice(-2);
  return `${year}/${next}`;
}

export function formatMatchDate(kickoffUtc: string | null): string {
  if (!kickoffUtc) {
    return 'Date TBC';
  }

  return kickoffUtc.slice(0, 10);
}
