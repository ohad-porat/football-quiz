import type { MatchListFilters, MatchRow, MatchSummary, Season } from './types';

export const COUNT_MATCHES_SQL = `SELECT COUNT(*) AS count FROM matches`;

export const LIST_SEASONS_SQL = `
SELECT DISTINCT s.year AS year
FROM seasons s
JOIN matches m ON m.season_id = s.id
ORDER BY s.year ASC
`;

const MATCH_SELECT = `
SELECT
  m.id AS id,
  m.kickoff_utc AS kickoffUtc,
  s.year AS seasonYear,
  home.name AS homeClubName,
  away.name AS awayClubName,
  m.home_goals AS homeGoals,
  m.away_goals AS awayGoals
FROM matches m
JOIN seasons s ON s.id = m.season_id
JOIN clubs home ON home.id = m.home_club_id
JOIN clubs away ON away.id = m.away_club_id
`;

export const GET_MATCH_SQL = `
${MATCH_SELECT}
WHERE m.id = ?
`;

export function listMatchesQuery(filters: MatchListFilters = {}): {
  sql: string;
  params: Array<string | number>;
} {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  const teamQuery = filters.teamQuery?.trim() ?? '';

  if (filters.seasonYear !== undefined) {
    clauses.push('s.year = ?');
    params.push(filters.seasonYear);
  }

  if (teamQuery.length > 0) {
    clauses.push('(lower(home.name) LIKE ? OR lower(away.name) LIKE ?)');
    const like = `%${teamQuery.toLowerCase()}%`;
    params.push(like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  return {
    sql: `${MATCH_SELECT} ${where} ORDER BY m.kickoff_utc ASC, m.id ASC`,
    params,
  };
}

export function mapMatch(row: MatchRow): MatchSummary {
  return {
    id: row.id,
    kickoffUtc: row.kickoffUtc,
    seasonYear: row.seasonYear,
    homeClubName: row.homeClubName,
    awayClubName: row.awayClubName,
    homeGoals: row.homeGoals,
    awayGoals: row.awayGoals,
  };
}

export function mapSeason(row: { year: number }): Season {
  return { year: row.year };
}
