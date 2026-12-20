import type { SQLiteDatabase } from 'expo-sqlite';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_SQL,
  LIST_SEASONS_SQL,
  listMatchesQuery,
  mapMatch,
  mapSeason,
} from './queries';
import type { MatchListFilters, MatchRow, MatchSummary, Season } from './types';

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

export async function getMatch(
  db: SQLiteDatabase,
  id: number,
): Promise<MatchSummary | null> {
  const row = await db.getFirstAsync<MatchRow>(GET_MATCH_SQL, [id]);
  return row ? mapMatch(row) : null;
}
