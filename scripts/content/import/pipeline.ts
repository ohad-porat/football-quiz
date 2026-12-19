import type { ApiFootballClient } from '../api-football/client';
import {
  PREMIER_LEAGUE_ID,
  type ApiFootballFixture,
  type ApiFootballLineup,
} from '../api-football/types';
import { applySchema, openContentDb, type ContentDb } from '../db';
import { CONTENT_DB_PATH } from '../paths';
import {
  ensurePlayerAlias,
  replaceMatchLineupPlayers,
  upsertClub,
  upsertCompetition,
  upsertMatch,
  upsertMatchTeamLineup,
  upsertPlayer,
  upsertSeason,
} from '../upserts';
import { aliasesForDisplayName, isMononym } from './names';
import { SLICE_MATCH_COUNT, SLICE_SEASON, selectBigSixSlice } from './slice';

export type ImportSliceOptions = {
  client: Pick<ApiFootballClient, 'getFixtures' | 'getFixtureLineups'>;
  dbPath?: string;
  season?: number;
  matchCount?: number;
};

export type ImportSliceResult = {
  season: number;
  matches: number;
  clubs: number;
  players: number;
  fixtureIds: number[];
};

function count(db: ContentDb, table: string): number {
  return (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
}

function upsertLineupSide(
  db: ContentDb,
  matchId: number,
  clubId: number,
  lineup: ApiFootballLineup,
): void {
  if (lineup.startXI.length !== 11) {
    throw new Error(
      `Expected 11 starters for ${lineup.team.name} in match ${matchId}, got ${lineup.startXI.length}`,
    );
  }

  const lineupId = upsertMatchTeamLineup(db, {
    matchId,
    clubId,
    formation: lineup.formation,
  });

  const players = lineup.startXI.map((entry, index) => {
    const displayName = entry.player.name.trim();
    const playerId = upsertPlayer(db, {
      apiFootballId: entry.player.id,
      displayName,
      isMononym: isMononym(displayName),
    });
    for (const alias of aliasesForDisplayName(displayName)) {
      ensurePlayerAlias(db, playerId, alias, 'import');
    }
    return {
      playerId,
      shirtNumber: entry.player.number,
      grid: entry.player.grid,
      sortOrder: index,
    };
  });

  replaceMatchLineupPlayers(db, lineupId, players);
}

export async function importBigSixSlice(
  options: ImportSliceOptions,
): Promise<ImportSliceResult> {
  const season = options.season ?? SLICE_SEASON;
  const matchCount = options.matchCount ?? SLICE_MATCH_COUNT;
  const dbPath = options.dbPath ?? CONTENT_DB_PATH;

  const fixtures = await options.client.getFixtures({
    league: PREMIER_LEAGUE_ID,
    season,
  });
  const slice = selectBigSixSlice(fixtures, matchCount);

  const db = openContentDb(dbPath);
  applySchema(db);

  try {
    const competitionId = upsertCompetition(db, {
      apiFootballId: PREMIER_LEAGUE_ID,
      name: 'Premier League',
      country: 'England',
      type: 'League',
      logoUrl: slice[0]?.league.logo ?? null,
    });
    const seasonId = upsertSeason(db, { competitionId, year: season });

    for (const fixture of slice) {
      const homeClubId = upsertClub(db, {
        apiFootballId: fixture.teams.home.id,
        name: fixture.teams.home.name,
        logoUrl: fixture.teams.home.logo,
        country: 'England',
      });
      const awayClubId = upsertClub(db, {
        apiFootballId: fixture.teams.away.id,
        name: fixture.teams.away.name,
        logoUrl: fixture.teams.away.logo,
        country: 'England',
      });

      const matchId = upsertMatch(db, {
        apiFootballId: fixture.fixture.id,
        seasonId,
        round: fixture.league.round,
        kickoffUtc: fixture.fixture.date,
        status: fixture.fixture.status.short,
        homeClubId,
        awayClubId,
        homeGoals: fixture.goals.home,
        awayGoals: fixture.goals.away,
        venue: fixture.fixture.venue.name,
      });

      const lineups = await options.client.getFixtureLineups(fixture.fixture.id);
      if (lineups.length !== 2) {
        throw new Error(
          `Expected 2 lineups for fixture ${fixture.fixture.id}, got ${lineups.length}`,
        );
      }

      for (const lineup of lineups) {
        const clubId =
          lineup.team.id === fixture.teams.home.id ? homeClubId : awayClubId;
        if (
          lineup.team.id !== fixture.teams.home.id &&
          lineup.team.id !== fixture.teams.away.id
        ) {
          throw new Error(
            `Lineup team ${lineup.team.id} is not in fixture ${fixture.fixture.id}`,
          );
        }
        upsertLineupSide(db, matchId, clubId, lineup);
      }
    }

    db.prepare(
      `INSERT INTO content_meta (key, value) VALUES (@key, @value)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    ).run({
      key: 'imported_slice',
      value: JSON.stringify({
        season,
        matchCount,
        fixtureIds: slice.map((fixture) => fixture.fixture.id),
      }),
    });

    return {
      season,
      matches: count(db, 'matches'),
      clubs: count(db, 'clubs'),
      players: count(db, 'players'),
      fixtureIds: slice.map((fixture: ApiFootballFixture) => fixture.fixture.id),
    };
  } finally {
    db.close();
  }
}
