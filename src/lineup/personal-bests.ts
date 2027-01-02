import type { MatchSummary } from '../content/types';
import {
  LINEUP_PLAYER_COUNT,
  TOP_RUN_LIMIT,
  type LineupRun,
  type NewLineupRun,
} from '../progress/queries';
import type { GameMode } from './game-mode';
import { roundIsComplete, type RoundEnd } from './round-end';
import { FULL_NAME_POINTS, HINTED_NAME_POINTS, roundScore, timeBonus } from './score';

export type FinishedRound = {
  mode: GameMode;
  match: MatchSummary;
  foundIds: ReadonlySet<number>;
  hintedIds: ReadonlySet<number>;
  end: Exclude<RoundEnd, 'playing'>;
  startedAt: number;
  endedAt: number;
};

/** The run to save for a finished round, or null when it is not kept. */
export function buildLineupRun(round: FinishedRound): NewLineupRun | null {
  if (round.mode !== 'timed') {
    return null;
  }

  const durationMs = Math.max(0, round.endedAt - round.startedAt);
  const score = roundScore({
    mode: round.mode,
    found: [...round.foundIds].map((playerId) => ({
      hinted: round.hintedIds.has(playerId),
    })),
    completed: roundIsComplete(round.end),
    elapsedMs: durationMs,
  });
  if (score <= 0) {
    return null;
  }

  return {
    mode: round.mode,
    matchApiFootballId: round.match.apiFootballId,
    homeClubName: round.match.homeClubName,
    awayClubName: round.match.awayClubName,
    kickoffUtc: round.match.kickoffUtc,
    score,
    durationMs,
    foundCount: round.foundIds.size,
    hintsUsed: round.hintedIds.size,
    finishedAt: round.endedAt,
  };
}

export function placeLine(place: number | null): string | null {
  if (place === null || place < 1 || place > TOP_RUN_LIMIT) {
    return null;
  }
  return place === 1 ? 'New personal best!' : `#${place} in your top 10`;
}

/** `All 22 found` or `Gave up, 15/22 found`. */
export function runResult(run: LineupRun): string {
  return run.foundCount === LINEUP_PLAYER_COUNT
    ? `All ${LINEUP_PLAYER_COUNT} found`
    : `Gave up, ${run.foundCount}/${LINEUP_PLAYER_COUNT} found`;
}

/** Splits a saved score. The bonus is null when the round was given up. */
export function runPoints(run: LineupRun): { names: number; bonus: number | null } {
  if (run.foundCount < LINEUP_PLAYER_COUNT) {
    return { names: run.score, bonus: null };
  }
  const bonus = timeBonus(run.durationMs);
  return { names: run.score - bonus, bonus };
}

/**
 * `10 taken, 1 found`: every hint taken, and how many were on players found.
 * Only the total is saved. Each hinted find costs the same, so the score gives the rest.
 */
export function runHints(run: LineupRun): string {
  const lost = run.foundCount * FULL_NAME_POINTS - runPoints(run).names;
  const found = lost / (FULL_NAME_POINTS - HINTED_NAME_POINTS);
  return `${run.hintsUsed} taken, ${found} found`;
}
