import type { ContentDb } from './db';
import { nowIso } from './db';

export type CompetitionInput = {
  apiFootballId: number;
  name: string;
  country?: string | null;
  type?: string | null;
  logoUrl?: string | null;
};

export type ClubInput = {
  apiFootballId: number;
  name: string;
  shortName?: string | null;
  code?: string | null;
  country?: string | null;
  logoUrl?: string | null;
};

export type PlayerInput = {
  apiFootballId: number;
  displayName: string;
  pitchName: string;
  firstname?: string | null;
  lastname?: string | null;
  isMononym?: boolean;
};

export type MatchInput = {
  apiFootballId: number;
  seasonId: number;
  round?: string | null;
  kickoffUtc?: string | null;
  status?: string | null;
  homeClubId: number;
  awayClubId: number;
  homeGoals?: number | null;
  awayGoals?: number | null;
  venue?: string | null;
};

/**
 * Upserts by api_football_id. Never creates duplicates.
 * Clubs with name_curated=1 keep name/short_name/code; logo/country still refresh.
 */
export function upsertCompetition(db: ContentDb, input: CompetitionInput): number {
  const now = nowIso();
  db.prepare(
    `INSERT INTO competitions (api_football_id, name, country, type, logo_url, created_at, updated_at)
     VALUES (@apiFootballId, @name, @country, @type, @logoUrl, @now, @now)
     ON CONFLICT(api_football_id) DO UPDATE SET
       name = excluded.name,
       country = excluded.country,
       type = excluded.type,
       logo_url = excluded.logo_url,
       updated_at = excluded.updated_at`,
  ).run({
    apiFootballId: input.apiFootballId,
    name: input.name,
    country: input.country ?? null,
    type: input.type ?? null,
    logoUrl: input.logoUrl ?? null,
    now,
  });

  const row = db
    .prepare(`SELECT id FROM competitions WHERE api_football_id = ?`)
    .get(input.apiFootballId) as { id: number };
  return row.id;
}

export function upsertSeason(
  db: ContentDb,
  input: {
    competitionId: number;
    year: number;
    startDate?: string | null;
    endDate?: string | null;
  },
): number {
  const now = nowIso();
  db.prepare(
    `INSERT INTO seasons (competition_id, year, start_date, end_date, created_at, updated_at)
     VALUES (@competitionId, @year, @startDate, @endDate, @now, @now)
     ON CONFLICT(competition_id, year) DO UPDATE SET
       start_date = excluded.start_date,
       end_date = excluded.end_date,
       updated_at = excluded.updated_at`,
  ).run({
    competitionId: input.competitionId,
    year: input.year,
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
    now,
  });

  const row = db
    .prepare(`SELECT id FROM seasons WHERE competition_id = ? AND year = ?`)
    .get(input.competitionId, input.year) as { id: number };
  return row.id;
}

export function upsertClub(db: ContentDb, input: ClubInput): number {
  const now = nowIso();
  const existing = db
    .prepare(
      `SELECT id, name_curated, name, short_name, code FROM clubs WHERE api_football_id = ?`,
    )
    .get(input.apiFootballId) as
    | {
        id: number;
        name_curated: number;
        name: string;
        short_name: string | null;
        code: string | null;
      }
    | undefined;

  if (!existing) {
    db.prepare(
      `INSERT INTO clubs (
         api_football_id, name, short_name, code, country, logo_url,
         name_curated, created_at, updated_at
       ) VALUES (
         @apiFootballId, @name, @shortName, @code, @country, @logoUrl,
         0, @now, @now
       )`,
    ).run({
      apiFootballId: input.apiFootballId,
      name: input.name,
      shortName: input.shortName ?? null,
      code: input.code ?? null,
      country: input.country ?? null,
      logoUrl: input.logoUrl ?? null,
      now,
    });
  } else if (existing.name_curated === 1) {
    db.prepare(
      `UPDATE clubs SET
         country = @country,
         logo_url = @logoUrl,
         updated_at = @now
       WHERE id = @id`,
    ).run({
      id: existing.id,
      country: input.country ?? null,
      logoUrl: input.logoUrl ?? null,
      now,
    });
  } else {
    db.prepare(
      `UPDATE clubs SET
         name = @name,
         short_name = @shortName,
         code = @code,
         country = @country,
         logo_url = @logoUrl,
         updated_at = @now
       WHERE id = @id`,
    ).run({
      id: existing.id,
      name: input.name,
      shortName: input.shortName ?? null,
      code: input.code ?? null,
      country: input.country ?? null,
      logoUrl: input.logoUrl ?? null,
      now,
    });
  }

  const row = db
    .prepare(`SELECT id FROM clubs WHERE api_football_id = ?`)
    .get(input.apiFootballId) as { id: number };
  return row.id;
}

export function upsertPlayer(db: ContentDb, input: PlayerInput): number {
  const now = nowIso();
  const existing = db
    .prepare(
      `SELECT id, display_name_curated FROM players WHERE api_football_id = ?`,
    )
    .get(input.apiFootballId) as
    | { id: number; display_name_curated: number }
    | undefined;

  const isMononym = input.isMononym ? 1 : 0;

  if (!existing) {
    db.prepare(
      `INSERT INTO players (
         api_football_id, display_name, pitch_name, firstname, lastname, is_mononym,
         display_name_curated, created_at, updated_at
       ) VALUES (
         @apiFootballId, @displayName, @pitchName, @firstname, @lastname, @isMononym,
         0, @now, @now
       )`,
    ).run({
      apiFootballId: input.apiFootballId,
      displayName: input.displayName,
      pitchName: input.pitchName,
      firstname: input.firstname ?? null,
      lastname: input.lastname ?? null,
      isMononym,
      now,
    });
  } else if (existing.display_name_curated === 1) {
    db.prepare(`UPDATE players SET updated_at = @now WHERE id = @id`).run({
      id: existing.id,
      now,
    });
  } else {
    db.prepare(
      `UPDATE players SET
         display_name = @displayName,
         pitch_name = @pitchName,
         firstname = @firstname,
         lastname = @lastname,
         is_mononym = @isMononym,
         updated_at = @now
       WHERE id = @id`,
    ).run({
      id: existing.id,
      displayName: input.displayName,
      pitchName: input.pitchName,
      firstname: input.firstname ?? null,
      lastname: input.lastname ?? null,
      isMononym,
      now,
    });
  }

  const row = db
    .prepare(`SELECT id FROM players WHERE api_football_id = ?`)
    .get(input.apiFootballId) as { id: number };
  return row.id;
}

/**
 * Adds an alias without duplicates.
 * Curated always wins: import never demotes curated; curated promotes an existing import row.
 */
export function ensurePlayerAlias(
  db: ContentDb,
  playerId: number,
  alias: string,
  source: 'import' | 'curated' = 'import',
): void {
  const now = nowIso();
  if (source === 'curated') {
    db.prepare(
      `INSERT INTO player_aliases (player_id, alias, source, created_at)
       VALUES (@playerId, @alias, 'curated', @now)
       ON CONFLICT(player_id, alias) DO UPDATE SET
         source = 'curated'`,
    ).run({ playerId, alias, now });
    return;
  }

  db.prepare(
    `INSERT INTO player_aliases (player_id, alias, source, created_at)
     VALUES (@playerId, @alias, 'import', @now)
     ON CONFLICT(player_id, alias) DO NOTHING`,
  ).run({ playerId, alias, now });
}

export function upsertMatch(db: ContentDb, input: MatchInput): number {
  const now = nowIso();
  db.prepare(
    `INSERT INTO matches (
       api_football_id, season_id, round, kickoff_utc, status,
       home_club_id, away_club_id, home_goals, away_goals, venue,
       is_featured, created_at, updated_at
     ) VALUES (
       @apiFootballId, @seasonId, @round, @kickoffUtc, @status,
       @homeClubId, @awayClubId, @homeGoals, @awayGoals, @venue,
       0, @now, @now
     )
     ON CONFLICT(api_football_id) DO UPDATE SET
       season_id = excluded.season_id,
       round = excluded.round,
       kickoff_utc = excluded.kickoff_utc,
       status = excluded.status,
       home_club_id = excluded.home_club_id,
       away_club_id = excluded.away_club_id,
       home_goals = excluded.home_goals,
       away_goals = excluded.away_goals,
       venue = excluded.venue,
       updated_at = excluded.updated_at`,
  ).run({
    apiFootballId: input.apiFootballId,
    seasonId: input.seasonId,
    round: input.round ?? null,
    kickoffUtc: input.kickoffUtc ?? null,
    status: input.status ?? null,
    homeClubId: input.homeClubId,
    awayClubId: input.awayClubId,
    homeGoals: input.homeGoals ?? null,
    awayGoals: input.awayGoals ?? null,
    venue: input.venue ?? null,
    now,
  });

  const row = db
    .prepare(`SELECT id FROM matches WHERE api_football_id = ?`)
    .get(input.apiFootballId) as { id: number };
  return row.id;
}

export function upsertMatchTeamLineup(
  db: ContentDb,
  input: {
    matchId: number;
    clubId: number;
    formation?: string | null;
    playerPrimary?: string | null;
    playerBorder?: string | null;
    gkPrimary?: string | null;
    gkBorder?: string | null;
  },
): number {
  const now = nowIso();
  const existing = db
    .prepare(
      `SELECT id, formation_curated, kit_curated FROM match_team_lineups
       WHERE match_id = ? AND club_id = ?`,
    )
    .get(input.matchId, input.clubId) as
    | { id: number; formation_curated: number; kit_curated: number }
    | undefined;

  const colors = {
    playerPrimary: input.playerPrimary ?? null,
    playerBorder: input.playerBorder ?? null,
    gkPrimary: input.gkPrimary ?? null,
    gkBorder: input.gkBorder ?? null,
  };

  if (!existing) {
    db.prepare(
      `INSERT INTO match_team_lineups (
         match_id, club_id, formation, player_primary, player_border, gk_primary, gk_border,
         formation_curated, created_at, updated_at
       ) VALUES (
         @matchId, @clubId, @formation, @playerPrimary, @playerBorder, @gkPrimary, @gkBorder,
         0, @now, @now
       )`,
    ).run({
      matchId: input.matchId,
      clubId: input.clubId,
      formation: input.formation ?? null,
      ...colors,
      now,
    });
  } else {
    db.prepare(
      `UPDATE match_team_lineups SET
         formation = CASE WHEN @writeFormation = 1 THEN @formation ELSE formation END,
         player_primary = CASE WHEN @writeKits = 1 THEN @playerPrimary ELSE player_primary END,
         player_border = CASE WHEN @writeKits = 1 THEN @playerBorder ELSE player_border END,
         gk_primary = CASE WHEN @writeKits = 1 THEN @gkPrimary ELSE gk_primary END,
         gk_border = CASE WHEN @writeKits = 1 THEN @gkBorder ELSE gk_border END,
         updated_at = @now
       WHERE id = @id`,
    ).run({
      id: existing.id,
      formation: input.formation ?? null,
      ...colors,
      writeFormation: existing.formation_curated === 1 ? 0 : 1,
      writeKits: existing.kit_curated === 1 ? 0 : 1,
      now,
    });
  }

  const row = db
    .prepare(
      `SELECT id FROM match_team_lineups WHERE match_id = ? AND club_id = ?`,
    )
    .get(input.matchId, input.clubId) as { id: number };
  return row.id;
}

export function replaceMatchLineupPlayers(
  db: ContentDb,
  matchTeamLineupId: number,
  players: Array<{
    playerId: number;
    shirtNumber?: number | null;
    grid?: string | null;
    sortOrder: number;
  }>,
): void {
  const insert = db.prepare(
    `INSERT INTO match_lineup_players (
       match_team_lineup_id, player_id, shirt_number, grid, sort_order
     ) VALUES (@matchTeamLineupId, @playerId, @shirtNumber, @grid, @sortOrder)`,
  );

  const tx = db.transaction(() => {
    db.prepare(
      `DELETE FROM match_lineup_players WHERE match_team_lineup_id = ?`,
    ).run(matchTeamLineupId);
    for (const player of players) {
      insert.run({
        matchTeamLineupId,
        playerId: player.playerId,
        shirtNumber: player.shirtNumber ?? null,
        grid: player.grid ?? null,
        sortOrder: player.sortOrder,
      });
    }
  });
  tx();
}
