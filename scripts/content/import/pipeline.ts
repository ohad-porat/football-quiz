import type { ApiFootballClient } from '../api-football/client';
import {
  PREMIER_LEAGUE_ID,
  type ApiFootballFixture,
  type ApiFootballLineup,
  type ApiFootballPlayerProfile,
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
import { applyCuratedKits } from './curated-kits';
import { applyCuratedNames } from './curated-names';
import { kitColorsFromApi } from './kit-colors';
import { resolveImportedPlayer } from './names';
import { SLICE_MATCH_COUNT, SLICE_SEASON, selectBigSixSlice } from './slice';

export type ImportSliceOptions = {
  client: Pick<
    ApiFootballClient,
    'getFixtures' | 'getFixtureLineups' | 'getTeamSeasonPlayers' | 'getPlayerProfile'
  >;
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

async function enrichImportedPlayerNames(
  db: ContentDb,
  client: ImportSliceOptions['client'],
  season: number,
  slice: ApiFootballFixture[],
  lineupNames: Map<number, string>,
): Promise<void> {
  const profiles = new Map<number, ApiFootballPlayerProfile>();
  const teamIds = [...new Set(slice.flatMap((fixture) => [fixture.teams.home.id, fixture.teams.away.id]))];

  for (const teamId of teamIds) {
    const teamPlayers = await client.getTeamSeasonPlayers(
      teamId,
      season,
      PREMIER_LEAGUE_ID,
    );
    for (const player of teamPlayers) {
      profiles.set(player.id, player);
    }
  }

  const imported = db
    .prepare(`SELECT api_football_id FROM players`)
    .all() as Array<{ api_football_id: number }>;

  for (const row of imported) {
    const lineupName = lineupNames.get(row.api_football_id);
    if (!lineupName) {
      continue;
    }
    let profile = profiles.get(row.api_football_id) ?? null;
    if (!profile) {
      profile = await client.getPlayerProfile(row.api_football_id);
    }
    const resolved = resolveImportedPlayer(lineupName, profile);
    const playerId = upsertPlayer(db, {
      apiFootballId: row.api_football_id,
      displayName: resolved.displayName,
      pitchName: resolved.pitchName,
      firstname: resolved.firstname,
      lastname: resolved.lastname,
      isMononym: resolved.isMononym,
    });
    for (const alias of resolved.aliases) {
      ensurePlayerAlias(db, playerId, alias, 'import');
    }
  }
}

function upsertLineupSide(
  db: ContentDb,
  matchId: number,
  clubId: number,
  lineup: ApiFootballLineup,
  lineupNames: Map<number, string>,
): void {
  if (lineup.startXI.length !== 11) {
    throw new Error(
      `Expected 11 starters for ${lineup.team.name} in match ${matchId}, got ${lineup.startXI.length}`,
    );
  }

  const kits = kitColorsFromApi(lineup.team.colors);
  const lineupId = upsertMatchTeamLineup(db, {
    matchId,
    clubId,
    formation: lineup.formation,
    playerPrimary: kits.playerPrimary,
    playerBorder: kits.playerBorder,
    gkPrimary: kits.gkPrimary,
    gkBorder: kits.gkBorder,
  });

  const players = lineup.startXI.map((entry, index) => {
    const lineupName = entry.player.name.trim();
    lineupNames.set(entry.player.id, lineupName);
    const resolved = resolveImportedPlayer(lineupName);
    const playerId = upsertPlayer(db, {
      apiFootballId: entry.player.id,
      displayName: resolved.displayName,
      pitchName: resolved.pitchName,
      firstname: resolved.firstname,
      lastname: resolved.lastname,
      isMononym: resolved.isMononym,
    });
    for (const alias of resolved.aliases) {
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
    const lineupNames = new Map<number, string>();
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
        upsertLineupSide(db, matchId, clubId, lineup, lineupNames);
      }
    }

    await enrichImportedPlayerNames(
      db,
      options.client,
      season,
      slice,
      lineupNames,
    );
    applyCuratedKits(db);
    applyCuratedNames(db);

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
