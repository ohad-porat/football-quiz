import { formatMatchDate } from '../content/format';
import type { MatchSummary } from '../content/types';
import {
  LINEUP_PLAYER_COUNT,
  TOP_RUN_LIMIT,
  type LineupRun,
  type NewLineupRun,
} from '../progress/queries';
import type { GameMode } from './game-mode';
import { roundIsComplete, type RoundEnd } from './round-end';
import { formatElapsed, roundScore } from './score';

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

export function bestRunDetails(run: LineupRun): string {
  const parts = [formatMatchDate(run.kickoffUtc), formatElapsed(run.durationMs)];
  if (run.foundCount < LINEUP_PLAYER_COUNT) {
    parts.push('Gave up');
  }
  return parts.join(' · ');
}

export function bestRunProgress(run: LineupRun): string {
  const hints = run.hintsUsed === 1 ? '1 hint' : `${run.hintsUsed} hints`;
  return `${run.foundCount}/${LINEUP_PLAYER_COUNT} players · ${hints}`;
}
