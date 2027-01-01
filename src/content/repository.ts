import type { SQLiteDatabase } from 'expo-sqlite';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_CLUB_IDS_SQL,
  GET_MATCH_SQL,
  LIST_MATCH_LINEUP_PLAYERS_SQL,
  LIST_MATCH_LINEUP_SIDES_SQL,
  LIST_MATCH_LOOKS_SQL,
  LIST_SEASONS_SQL,
  buildMatchLineups,
  listMatchesQuery,
  listRunGamesQuery,
  mapMatch,
  mapSeason,
} from './queries';
import type {
  LineupPlayerRow,
  LineupSideRow,
  MatchClubIdsRow,
  MatchLineups,
  MatchListFilters,
  MatchLook,
  MatchRow,
  MatchSummary,
  RunGame,
  Season,
} from './types';

export async function countMatches(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(COUNT_MATCHES_SQL);
  return row?.count ?? 0;
}

export async function listSeasons(db: SQLiteDatabase): Promise<Season[]> {
  const rows = await db.getAllAsync<{ year: number }>(LIST_SEASONS_SQL);
  return rows.map(mapSeason);
}

export async function listMatches(
  db: SQLiteDatabase,
  filters: MatchListFilters = {},
): Promise<MatchSummary[]> {
  const { sql, params } = listMatchesQuery(filters);
  const rows = await db.getAllAsync<MatchRow>(sql, params);
  return rows.map(mapMatch);
}

export async function listMatchLooks(
  db: SQLiteDatabase,
): Promise<ReadonlyMap<number, MatchLook>> {
  const rows = await db.getAllAsync<MatchLook>(LIST_MATCH_LOOKS_SQL);
  return new Map(rows.map((row) => [row.matchId, row]));
}

/** Games keyed by API-Football ID. */
export async function listRunGames(
  db: SQLiteDatabase,
  apiFootballIds: readonly number[],
): Promise<ReadonlyMap<number, RunGame>> {
  const { sql, params } = listRunGamesQuery(apiFootballIds);
  const rows = await db.getAllAsync<RunGame>(sql, params);
  return new Map(rows.map((row) => [row.apiFootballId, row]));
}

export async function getMatch(
  db: SQLiteDatabase,
  id: number,
): Promise<MatchSummary | null> {
  const row = await db.getFirstAsync<MatchRow>(GET_MATCH_SQL, [id]);
  return row ? mapMatch(row) : null;
}

export async function getMatchLineups(
  db: SQLiteDatabase,
  matchId: number,
): Promise<MatchLineups | null> {
  const clubIds = await db.getFirstAsync<MatchClubIdsRow>(GET_MATCH_CLUB_IDS_SQL, [
    matchId,
  ]);
  if (!clubIds) {
    return null;
  }

  const sides = await db.getAllAsync<LineupSideRow>(LIST_MATCH_LINEUP_SIDES_SQL, [
    matchId,
  ]);
  const players = await db.getAllAsync<LineupPlayerRow>(
    LIST_MATCH_LINEUP_PLAYERS_SQL,
    [matchId],
  );
  return buildMatchLineups(matchId, clubIds, sides, players);
}
