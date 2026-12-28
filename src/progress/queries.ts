import type { GameMode } from '../lineup/game-mode';

export const LINEUP_PLAYER_COUNT = 22;
export const TOP_RUN_LIMIT = 10;
export const PROGRESS_SCHEMA_VERSION = 1;

export type NewLineupRun = {
  mode: GameMode;
  matchApiFootballId: number;
  homeClubName: string;
  awayClubName: string;
  kickoffUtc: string | null;
  score: number;
  durationMs: number;
  foundCount: number;
  hintsUsed: number;
  finishedAt: number;
};

export type LineupRun = NewLineupRun & { id: number };

export type LineupRunRow = LineupRun;

export const READ_SCHEMA_VERSION_SQL = 'PRAGMA user_version';

const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS lineup_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL,
  match_api_football_id INTEGER NOT NULL,
  home_club_name TEXT NOT NULL,
  away_club_name TEXT NOT NULL,
  kickoff_utc TEXT,
  score INTEGER NOT NULL CHECK (score > 0),
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  found_count INTEGER NOT NULL CHECK (found_count BETWEEN 0 AND ${LINEUP_PLAYER_COUNT}),
  hints_used INTEGER NOT NULL CHECK (hints_used >= 0),
  finished_at INTEGER NOT NULL
);
PRAGMA user_version = ${PROGRESS_SCHEMA_VERSION};
`;

/** SQL that brings the progress database up to date, or null when it already is. */
export function migrationSql(version: number): string | null {
  return version < PROGRESS_SCHEMA_VERSION ? SCHEMA_V1_SQL : null;
}

export const INSERT_LINEUP_RUN_SQL = `
INSERT INTO lineup_runs (
  mode,
  match_api_football_id,
  home_club_name,
  away_club_name,
  kickoff_utc,
  score,
  duration_ms,
  found_count,
  hints_used,
  finished_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export function insertLineupRunParams(run: NewLineupRun): (string | number | null)[] {
  return [
    run.mode,
    run.matchApiFootballId,
    run.homeClubName,
    run.awayClubName,
    run.kickoffUtc,
    run.score,
    run.durationMs,
    run.foundCount,
    run.hintsUsed,
    run.finishedAt,
  ];
}

export const LIST_TOP_LINEUP_RUNS_SQL = `
SELECT
  id,
  mode,
  match_api_football_id AS matchApiFootballId,
  home_club_name AS homeClubName,
  away_club_name AS awayClubName,
  kickoff_utc AS kickoffUtc,
  score,
  duration_ms AS durationMs,
  found_count AS foundCount,
  hints_used AS hintsUsed,
  finished_at AS finishedAt
FROM lineup_runs
WHERE mode = ?
ORDER BY
  score DESC,
  (found_count = ${LINEUP_PLAYER_COUNT}) DESC,
  duration_ms ASC,
  finished_at ASC,
  id ASC
LIMIT ?
`;

export const TOP_LINEUP_RUNS_PARAMS: (string | number)[] = ['timed', TOP_RUN_LIMIT];

export function mapLineupRun(row: LineupRunRow): LineupRun {
  return {
    id: row.id,
    mode: row.mode,
    matchApiFootballId: row.matchApiFootballId,
    homeClubName: row.homeClubName,
    awayClubName: row.awayClubName,
    kickoffUtc: row.kickoffUtc,
    score: row.score,
    durationMs: row.durationMs,
    foundCount: row.foundCount,
    hintsUsed: row.hintsUsed,
    finishedAt: row.finishedAt,
  };
}

/** 1-based place of a run in the top list, or null when it is not there. */
export function placeOfRun(top: readonly LineupRun[], id: number): number | null {
  const index = top.findIndex((entry) => entry.id === id);
  return index === -1 ? null : index + 1;
}
