import type { MatchSummary } from './types';

/** One of the given matches, or null when there are none. */
export function pickRandomMatch(
  matches: MatchSummary[],
  random: () => number = Math.random,
): MatchSummary | null {
  const index = Math.min(matches.length - 1, Math.floor(random() * matches.length));
  return matches[index] ?? null;
}
