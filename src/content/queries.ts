import type {
  LineupPlayer,
  LineupPlayerRow,
  LineupSideRow,
  MatchClubIdsRow,
  MatchLineups,
  MatchListFilters,
  MatchRow,
  MatchSummary,
  Season,
} from './types';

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
  m.api_football_id AS apiFootballId,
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

/** "v", "vs", or "vs." typed between two teams. */
const VERSUS = /^(v|vs)\.?$/;

export function listMatchesQuery(filters: MatchListFilters = {}): {
  sql: string;
  params: (string | number)[];
} {
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  const words = (filters.teamQuery ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '' && !VERSUS.test(word));

  if (filters.seasonYear !== undefined) {
    clauses.push('s.year = ?');
    params.push(filters.seasonYear);
  }

  // Every word must appear in one of the two team names.
  for (const word of words) {
    clauses.push('(lower(home.name) LIKE ? OR lower(away.name) LIKE ?)');
    params.push(`%${word}%`, `%${word}%`);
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
    apiFootballId: row.apiFootballId,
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

export const GET_MATCH_CLUB_IDS_SQL = `
SELECT
  m.home_club_id AS homeClubId,
  m.away_club_id AS awayClubId
FROM matches m
WHERE m.id = ?
`;

export const LIST_MATCH_LINEUP_SIDES_SQL = `
SELECT
  l.club_id AS clubId,
  c.name AS clubName,
  l.formation AS formation,
  l.player_primary AS playerPrimary,
  l.player_border AS playerBorder,
  l.gk_primary AS gkPrimary,
  l.gk_border AS gkBorder
FROM match_team_lineups l
JOIN clubs c ON c.id = l.club_id
WHERE l.match_id = ?
`;

/** Shirt colors and competition for every match, for the match list. */
export const LIST_MATCH_LOOKS_SQL = `
SELECT
  m.id AS matchId,
  comp.name AS competitionName,
  home.player_primary AS homePrimary,
  away.player_primary AS awayPrimary
FROM matches m
JOIN seasons s ON s.id = m.season_id
JOIN competitions comp ON comp.id = s.competition_id
LEFT JOIN match_team_lineups home ON home.match_id = m.id AND home.club_id = m.home_club_id
LEFT JOIN match_team_lineups away ON away.match_id = m.id AND away.club_id = m.away_club_id
`;

/** The games behind saved runs, by API-Football ID. */
export function listRunGamesQuery(apiFootballIds: readonly number[]): {
  sql: string;
  params: number[];
} {
  return {
    sql: `
SELECT
  m.id AS matchId,
  m.api_football_id AS apiFootballId,
  comp.name AS competitionName,
  m.home_goals AS homeGoals,
  m.away_goals AS awayGoals
FROM matches m
JOIN seasons s ON s.id = m.season_id
JOIN competitions comp ON comp.id = s.competition_id
WHERE m.api_football_id IN (${apiFootballIds.map(() => '?').join(', ')})
`,
    params: [...apiFootballIds],
  };
}

export const LIST_MATCH_LINEUP_PLAYERS_SQL = `
SELECT
  l.club_id AS clubId,
  p.id AS playerId,
  p.display_name AS displayName,
  p.pitch_name AS pitchName,
  (
    SELECT group_concat(a.alias, char(31))
    FROM player_aliases a
    WHERE a.player_id = p.id AND a.source = 'curated'
  ) AS curatedNames,
  lp.shirt_number AS shirtNumber,
  lp.grid AS grid,
  lp.sort_order AS sortOrder
FROM match_team_lineups l
JOIN match_lineup_players lp ON lp.match_team_lineup_id = l.id
JOIN players p ON p.id = lp.player_id
WHERE l.match_id = ?
ORDER BY l.club_id ASC, lp.sort_order ASC
`;

export function mapLineupPlayer(row: LineupPlayerRow): LineupPlayer {
  return {
    playerId: row.playerId,
    displayName: row.displayName,
    pitchName: row.pitchName,
    acceptedNames: [
      ...new Set([
        row.pitchName,
        row.displayName,
        ...(row.curatedNames?.split('\u001f') ?? []),
      ]),
    ],
    shirtNumber: row.shirtNumber,
    grid: row.grid,
    sortOrder: row.sortOrder,
  };
}

export function buildMatchLineups(
  matchId: number,
  clubIds: MatchClubIdsRow,
  sides: LineupSideRow[],
  players: LineupPlayerRow[],
): MatchLineups | null {
  const homeSide = sides.find((side) => side.clubId === clubIds.homeClubId);
  const awaySide = sides.find((side) => side.clubId === clubIds.awayClubId);
  if (!homeSide || !awaySide) {
    return null;
  }

  const homePlayers = players
    .filter((row) => row.clubId === clubIds.homeClubId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(mapLineupPlayer);
  const awayPlayers = players
    .filter((row) => row.clubId === clubIds.awayClubId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(mapLineupPlayer);

  if (homePlayers.length !== 11 || awayPlayers.length !== 11) {
    return null;
  }

  return {
    matchId,
    home: {
      clubName: homeSide.clubName,
      formation: homeSide.formation,
      kits: {
        playerPrimary: homeSide.playerPrimary,
        playerBorder: homeSide.playerBorder,
        gkPrimary: homeSide.gkPrimary,
        gkBorder: homeSide.gkBorder,
      },
      players: homePlayers,
    },
    away: {
      clubName: awaySide.clubName,
      formation: awaySide.formation,
      kits: {
        playerPrimary: awaySide.playerPrimary,
        playerBorder: awaySide.playerBorder,
        gkPrimary: awaySide.gkPrimary,
        gkBorder: awaySide.gkBorder,
      },
      players: awayPlayers,
    },
  };
}
