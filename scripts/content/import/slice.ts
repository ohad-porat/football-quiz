import type { ApiFootballFixture } from '../api-football/types';

export const SLICE_SEASON = 2024;
export const SLICE_MATCH_COUNT = 15;

/** API-Football club IDs for the traditional Big Six. */
export const BIG_SIX_IDS = new Set<number>([
  33, // Manchester United
  40, // Liverpool
  42, // Arsenal
  47, // Tottenham
  49, // Chelsea
  50, // Manchester City
]);

export function isFinished(fixture: ApiFootballFixture): boolean {
  return fixture.fixture.status.short === 'FT';
}

export function isBigSixFixture(fixture: ApiFootballFixture): boolean {
  return (
    BIG_SIX_IDS.has(fixture.teams.home.id) && BIG_SIX_IDS.has(fixture.teams.away.id)
  );
}

function clubsIn(fixture: ApiFootballFixture): number[] {
  return [fixture.teams.home.id, fixture.teams.away.id];
}

/**
 * Pick `count` finished Big Six vs Big Six matches.
 * Guarantees every Big Six club appears at least once when the candidate pool allows it.
 */
export function selectBigSixSlice(
  fixtures: ApiFootballFixture[],
  count: number = SLICE_MATCH_COUNT,
): ApiFootballFixture[] {
  const candidates = fixtures
    .filter((fixture) => isFinished(fixture) && isBigSixFixture(fixture))
    .sort((a, b) => a.fixture.timestamp - b.fixture.timestamp);

  if (candidates.length < count) {
    throw new Error(
      `Need ${count} finished Big Six fixtures, found ${candidates.length}`,
    );
  }

  const selected: ApiFootballFixture[] = [];
  const selectedIds = new Set<number>();
  const covered = new Set<number>();

  for (const fixture of candidates) {
    if (covered.size === BIG_SIX_IDS.size) {
      break;
    }
    const clubs = clubsIn(fixture);
    if (clubs.some((id) => !covered.has(id))) {
      selected.push(fixture);
      selectedIds.add(fixture.fixture.id);
      for (const id of clubs) {
        covered.add(id);
      }
    }
  }

  const missing = [...BIG_SIX_IDS].filter((id) => !covered.has(id));
  if (missing.length > 0) {
    throw new Error(`Big Six slice is missing club ids: ${missing.join(', ')}`);
  }

  const remaining = candidates.filter((fixture) => !selectedIds.has(fixture.fixture.id));
  const stillNeeded = count - selected.length;
  if (stillNeeded > remaining.length) {
    throw new Error('Not enough remaining Big Six fixtures to fill the slice');
  }

  if (stillNeeded > 0) {
    for (let i = 0; i < stillNeeded; i += 1) {
      const index = Math.round((i * (remaining.length - 1)) / Math.max(stillNeeded - 1, 1));
      const fixture = remaining[index];
      if (!selectedIds.has(fixture.fixture.id)) {
        selected.push(fixture);
        selectedIds.add(fixture.fixture.id);
      }
    }
  }

  // Even spacing can theoretically collide on the same index when rounding; fill any gap.
  for (const fixture of remaining) {
    if (selected.length >= count) {
      break;
    }
    if (!selectedIds.has(fixture.fixture.id)) {
      selected.push(fixture);
      selectedIds.add(fixture.fixture.id);
    }
  }

  selected.sort((a, b) => a.fixture.timestamp - b.fixture.timestamp);

  if (selected.length !== count) {
    throw new Error(`Expected ${count} slice fixtures, got ${selected.length}`);
  }

  const sliceClubs = new Set(selected.flatMap(clubsIn));
  for (const id of BIG_SIX_IDS) {
    if (!sliceClubs.has(id)) {
      throw new Error(`Selected slice is missing club id ${id}`);
    }
  }

  return selected;
}
