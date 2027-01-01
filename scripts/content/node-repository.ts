import type Database from 'better-sqlite3';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_CLUB_IDS_SQL,
  GET_MATCH_SQL,
  LIST_MATCH_LINEUP_PLAYERS_SQL,
  LIST_MATCH_LINEUP_SIDES_SQL,
  LIST_SEASONS_SQL,
  buildMatchLineups,
  listMatchesQuery,
  listRunGamesQuery,
  mapMatch,
  mapSeason,
} from '../../src/content/queries';
import type {
  LineupPlayerRow,
  LineupSideRow,
  MatchClubIdsRow,
  MatchLineups,
  MatchListFilters,
  MatchRow,
  MatchSummary,
  RunGame,
  Season,
} from '../../src/content/types';

export function countMatches(db: Database.Database): number {
  const row = db.prepare(COUNT_MATCHES_SQL).get() as { count: number };
  return row.count;
}

export function listSeasons(db: Database.Database): Season[] {
  return (db.prepare(LIST_SEASONS_SQL).all() as { year: number }[]).map(mapSeason);
}

export function listMatches(
  db: Database.Database,
  filters: MatchListFilters = {},
): MatchSummary[] {
  const { sql, params } = listMatchesQuery(filters);
  return (db.prepare(sql).all(...params) as MatchRow[]).map(mapMatch);
}

export function listRunGames(db: Database.Database, apiFootballIds: number[]): RunGame[] {
  const { sql, params } = listRunGamesQuery(apiFootballIds);
  return db.prepare(sql).all(...params) as RunGame[];
}

export function getMatch(db: Database.Database, id: number): MatchSummary | null {
  const row = db.prepare(GET_MATCH_SQL).get(id) as MatchRow | undefined;
  return row ? mapMatch(row) : null;
}

export function getMatchLineups(
  db: Database.Database,
  matchId: number,
): MatchLineups | null {
  const clubIds = db.prepare(GET_MATCH_CLUB_IDS_SQL).get(matchId) as
    | MatchClubIdsRow
    | undefined;
  if (!clubIds) {
    return null;
  }

  const sides = db.prepare(LIST_MATCH_LINEUP_SIDES_SQL).all(matchId) as LineupSideRow[];
  const players = db
    .prepare(LIST_MATCH_LINEUP_PLAYERS_SQL)
    .all(matchId) as LineupPlayerRow[];
  return buildMatchLineups(matchId, clubIds, sides, players);
}
