import type Database from 'better-sqlite3';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_SQL,
  LIST_SEASONS_SQL,
  listMatchesQuery,
  mapMatch,
  mapSeason,
} from '../../src/content/queries';
import type {
  MatchListFilters,
  MatchRow,
  MatchSummary,
  Season,
} from '../../src/content/types';

export function countMatches(db: Database.Database): number {
  const row = db.prepare(COUNT_MATCHES_SQL).get() as { count: number };
  return row.count;
}

export function listSeasons(db: Database.Database): Season[] {
  return (db.prepare(LIST_SEASONS_SQL).all() as Array<{ year: number }>).map(mapSeason);
}

export function listMatches(
  db: Database.Database,
  filters: MatchListFilters = {},
): MatchSummary[] {
  const { sql, params } = listMatchesQuery(filters);
  return (db.prepare(sql).all(...params) as MatchRow[]).map(mapMatch);
}

export function getMatch(db: Database.Database, id: number): MatchSummary | null {
  const row = db.prepare(GET_MATCH_SQL).get(id) as MatchRow | undefined;
  return row ? mapMatch(row) : null;
}
