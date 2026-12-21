import type { MatchListFilters, MatchSummary } from './types';

export function hasActiveFilter(filters: MatchListFilters): boolean {
  return Boolean(filters.teamQuery?.trim()) || filters.seasonYear !== undefined;
}

export function pickRandomMatch(
  filtered: MatchSummary[],
  allImported: MatchSummary[],
  random: () => number = Math.random,
): MatchSummary | null {
  const pool = filtered.length > 0 ? filtered : allImported;
  if (pool.length === 0) {
    return null;
  }

  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index] ?? null;
}
