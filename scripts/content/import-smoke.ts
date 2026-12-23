/**
 * Offline import smoke: slice coverage, idempotent re-run, curated fields preserved.
 * No API key or network required.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { ApiFootballFixture, ApiFootballLineup } from './api-football/types';
import { initEmptyContentDb, openContentDb } from './db';
import { applyCuratedNames } from './import/curated-names';
import {
  kitColorsFromApi,
  normalizeKitHex,
} from './import/kit-colors';
import { aliasesForDisplayName, resolveImportedPlayer } from './import/names';
import { importBigSixSlice } from './import/pipeline';
import { BIG_SIX_IDS, selectBigSixSlice } from './import/slice';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const CLUBS = [
  { id: 33, name: 'Manchester United' },
  { id: 40, name: 'Liverpool' },
  { id: 42, name: 'Arsenal' },
  { id: 47, name: 'Tottenham' },
  { id: 49, name: 'Chelsea' },
  { id: 50, name: 'Manchester City' },
] as const;

function fixture(
  id: number,
  timestamp: number,
  home: (typeof CLUBS)[number],
  away: (typeof CLUBS)[number],
): ApiFootballFixture {
  return {
    fixture: {
      id,
      referee: null,
      timezone: 'UTC',
      date: new Date(timestamp * 1000).toISOString(),
      timestamp,
      venue: { id: 1, name: 'Test Ground', city: 'London' },
      status: { long: 'Match Finished', short: 'FT', elapsed: 90, extra: null },
    },
    league: {
      id: 39,
      name: 'Premier League',
      country: 'England',
      logo: null,
      flag: null,
      season: 2024,
      round: 'Regular Season - 1',
    },
    teams: {
      home: { id: home.id, name: home.name, logo: null, winner: null },
      away: { id: away.id, name: away.name, logo: null, winner: null },
    },
    goals: { home: 1, away: 0 },
    score: {
      halftime: { home: 0, away: 0 },
      fulltime: { home: 1, away: 0 },
      extratime: { home: null, away: null },
      penalty: { home: null, away: null },
    },
  };
}

function startXI(teamId: number): ApiFootballLineup['startXI'] {
  return Array.from({ length: 11 }, (_, i) => ({
    player: {
      // One Arsenal player carries an ID listed in the names file.
      id: teamId === 42 && i === 1 ? 22224 : teamId * 100 + i + 1,
      name: i === 0 ? 'Jorginho' : `P. Player${teamId}${i}`,
      number: i + 1,
      pos: i === 0 ? 'G' : 'M',
      grid: `1:${i + 1}`,
    },
  }));
}

function lineupsFor(fixtureRow: ApiFootballFixture): ApiFootballLineup[] {
  return [fixtureRow.teams.home, fixtureRow.teams.away].map((team) => ({
    team: {
      id: team.id,
      name: team.name,
      logo: null,
      colors: {
        player: {
          primary: team.id === 47 ? '#ffffff' : '034694',
          number: '000000',
          border: team.id === 47 ? null : '034694',
        },
        goalkeeper: {
          primary: 'e9ff43',
          number: '000000',
          border: 'nope',
        },
      },
    },
    formation: '4-3-3',
    startXI: startXI(team.id),
    substitutes: [],
  }));
}

function count(dbPath: string, table: string): number {
  const db = openContentDb(dbPath);
  try {
    return (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
  } finally {
    db.close();
  }
}

function gabriel(dbPath: string): { pitch: string; display: string; curated: string } {
  const db = openContentDb(dbPath);
  try {
    const player = db
      .prepare(`SELECT id, display_name, pitch_name FROM players WHERE api_football_id = 22224`)
      .get() as { id: number; display_name: string; pitch_name: string };
    const aliases = db
      .prepare(
        `SELECT alias FROM player_aliases
         WHERE player_id = ? AND source = 'curated' ORDER BY alias`,
      )
      .all(player.id) as Array<{ alias: string }>;
    return {
      pitch: player.pitch_name,
      display: player.display_name,
      curated: aliases.map((row) => row.alias).join('|'),
    };
  } finally {
    db.close();
  }
}

function assertGabriel(dbPath: string, when: string): void {
  const player = gabriel(dbPath);
  assert(player.pitch === 'Gabriel', `${when}: listed shirt name`);
  assert(player.display === 'Gabriel Magalhães', `${when}: listed shown name`);
  assert(
    player.curated === 'Gabriel|Gabriel Magalhães|Magalhães',
    `${when}: listed curated aliases, got ${player.curated}`,
  );
}

async function main(): Promise<void> {
  assert(
    aliasesForDisplayName('B. Saka').includes('Saka'),
    'initial + surname alias',
  );
  assert(
    aliasesForDisplayName('M. van de Ven').includes('van de Ven'),
    'particle surname alias',
  );
  assert(aliasesForDisplayName('Jorginho').includes('Jorginho'), 'mononym alias');
  assert(
    aliasesForDisplayName('Son Heung-Min').includes('Son'),
    'family-name-first alias',
  );

  assert(normalizeKitHex('#D00027') === 'd00027', 'hash hex becomes lowercase');
  assert(normalizeKitHex('fff') === 'ffffff', '3-digit hex expands');
  assert(normalizeKitHex('nope') === null, 'invalid hex is missing');
  assert(normalizeKitHex(null) === null, 'null hex is missing');

  const kits = kitColorsFromApi({
    player: { primary: '034694', number: 'ffffff', border: '034694' },
    goalkeeper: { primary: 'e9ff43', number: '000000', border: null },
  });
  assert(kits.playerPrimary === '034694', 'player primary stored');
  assert(kits.playerBorder === '034694', 'player border stored');
  assert(kits.gkPrimary === 'e9ff43', 'keeper primary stored');
  assert(kits.gkBorder === null, 'missing keeper border stays null');

  const saka = resolveImportedPlayer('B. Saka', {
    name: 'B. Saka',
    firstname: 'Bukayo Ayoyinka Temidayo',
    lastname: 'Saka',
  });
  assert(saka.displayName === 'Bukayo Saka', 'full display name from profile');
  assert(saka.pitchName === 'Saka', 'pitch name is football surname');
  assert(saka.firstname === 'Bukayo', 'common first name');
  assert(saka.lastname === 'Saka', 'lastname');
  assert(saka.aliases.includes('Bukayo Saka'), 'full-name alias');
  assert(saka.aliases.includes('Bukayo'), 'first-name alias');
  assert(saka.aliases.includes('Saka'), 'surname alias');
  assert(saka.aliases.includes('B. Saka'), 'lineup abbreviation alias');

  const son = resolveImportedPlayer('Son Heung-Min', {
    name: 'Son Heung-Min',
    firstname: 'Heung-Min',
    lastname: 'Son',
  });
  assert(son.displayName === 'Son Heung-Min', 'keep known family-name-first display');
  assert(son.pitchName === 'Son', 'family-name-first pitch name');
  assert(son.aliases.includes('Son'), 'Son alias');
  assert(son.aliases.includes('Heung-Min'), 'given-name alias');

  const salah = resolveImportedPlayer('M. Salah', {
    name: 'M. Salah',
    firstname: 'Mohamed',
    lastname: 'Salah Hamed Mahrous Ghaly',
  });
  assert(salah.displayName === 'Mohamed Salah', 'quiz display uses lineup surname');
  assert(salah.pitchName === 'Salah', 'pitch name ignores legal lastname');
  assert(salah.lastname === 'Salah Hamed Mahrous Ghaly', 'store legal lastname');
  assert(salah.aliases.includes('Salah'), 'football surname alias');
  assert(salah.aliases.includes('M. Salah'), 'lineup abbreviation alias');

  const ederson = resolveImportedPlayer('Ederson', {
    name: 'Ederson',
    firstname: 'Ederson',
    lastname: 'Santana de Moraes',
  });
  assert(ederson.displayName === 'Ederson', 'keep mononym lineup display');
  assert(ederson.pitchName === 'Ederson', 'mononym pitch name');
  assert(ederson.isMononym, 'mononym flag');

  const vanDijk = resolveImportedPlayer('V. van Dijk', {
    name: 'V. van Dijk',
    firstname: 'Virgil',
    lastname: 'van Dijk',
  });
  assert(vanDijk.displayName === 'Virgil van Dijk', 'particle surname stays on display name');
  assert(vanDijk.pitchName === 'van Dijk', 'particle surname stays on pitch name');

  const macAllister = resolveImportedPlayer('A. Mac Allister', {
    name: 'A. Mac Allister',
    firstname: 'Alexis',
    lastname: 'Mac Allister',
  });
  assert(macAllister.pitchName === 'Mac Allister', 'Mac particle stays on pitch name');
  assert(ederson.aliases.includes('Ederson'), 'mononym alias');

  const games: ApiFootballFixture[] = [
    fixture(1, 1, CLUBS[2], CLUBS[3]), // Arsenal vs Tottenham
    fixture(2, 2, CLUBS[5], CLUBS[4]), // City vs Chelsea
    fixture(3, 3, CLUBS[0], CLUBS[1]), // United vs Liverpool
    fixture(4, 4, CLUBS[2], CLUBS[5]),
    fixture(5, 5, CLUBS[1], CLUBS[4]),
    fixture(6, 6, CLUBS[3], CLUBS[0]),
    fixture(7, 7, CLUBS[4], CLUBS[2]),
    fixture(8, 8, CLUBS[5], CLUBS[1]),
  ];

  const slice = selectBigSixSlice(games, 6);
  assert(slice.length === 6, 'slice size');
  const covered = new Set(slice.flatMap((g) => [g.teams.home.id, g.teams.away.id]));
  for (const id of BIG_SIX_IDS) {
    assert(covered.has(id), `slice missing club ${id}`);
  }

  const tmpDb = path.join(os.tmpdir(), `football-quiz-import-${Date.now()}.sqlite`);
  initEmptyContentDb(tmpDb).close();

  const client = {
    getFixtures: async () => games,
    getFixtureLineups: async (fixtureId: number) => {
      const row = games.find((g) => g.fixture.id === fixtureId);
      if (!row) {
        throw new Error(`missing mock fixture ${fixtureId}`);
      }
      return lineupsFor(row);
    },
    getTeamSeasonPlayers: async (teamId: number) =>
      startXI(teamId).map((entry) => ({
        id: entry.player.id,
        name: entry.player.name,
        firstname: entry.player.name === 'Jorginho' ? 'Jorginho' : 'Pat',
        lastname: entry.player.name === 'Jorginho' ? 'Jorginho' : entry.player.name.replace(/^P\.\s+/, ''),
      })),
    getPlayerProfile: async (playerId: number) => ({
      id: playerId,
      name: `P. Player${playerId}`,
      firstname: 'Pat',
      lastname: `Player${playerId}`,
    }),
  };

  try {
    await importBigSixSlice({
      client,
      dbPath: tmpDb,
      matchCount: 6,
    });

    assertGabriel(tmpDb, 'first import');

    const matches1 = count(tmpDb, 'matches');
    const clubs1 = count(tmpDb, 'clubs');
    const players1 = count(tmpDb, 'players');
    const lineupPlayers1 = count(tmpDb, 'match_lineup_players');
    assert(matches1 === 6, `expected 6 matches, got ${matches1}`);
    assert(clubs1 === 6, `expected 6 clubs, got ${clubs1}`);
    assert(lineupPlayers1 === 6 * 22, `expected 132 lineup slots, got ${lineupPlayers1}`);
    const named = openContentDb(tmpDb);
    const enriched = named
      .prepare(
        `SELECT display_name, firstname, lastname FROM players WHERE display_name LIKE 'Pat %' LIMIT 1`,
      )
      .get() as { display_name: string; firstname: string; lastname: string } | undefined;
    named.close();
    assert(enriched?.firstname === 'Pat', 'import stores firstname from player profile');
    assert(
      Boolean(enriched?.display_name.startsWith('Pat ')),
      'import stores full display name',
    );

    const kitsDb = openContentDb(tmpDb);
    const spurs = kitsDb
      .prepare(
        `SELECT l.player_primary, l.player_border, l.gk_primary, l.gk_border
         FROM match_team_lineups l
         JOIN clubs c ON c.id = l.club_id
         WHERE c.api_football_id = 47
         LIMIT 1`,
      )
      .get() as {
      player_primary: string | null;
      player_border: string | null;
      gk_primary: string | null;
      gk_border: string | null;
    };
    kitsDb.close();
    assert(spurs.player_primary === 'ffffff', 'import stores hash-free player primary');
    assert(spurs.player_border === null, 'missing player border stored as null');
    assert(spurs.gk_primary === 'e9ff43', 'import stores keeper primary');
    assert(spurs.gk_border === null, 'invalid keeper border stored as null');

    const db = openContentDb(tmpDb);
    const arsenal = db
      .prepare(`SELECT id FROM clubs WHERE api_football_id = 42`)
      .get() as { id: number };
    db.prepare(`UPDATE clubs SET name_curated = 1, name = 'Arsenal FC' WHERE id = ?`).run(
      arsenal.id,
    );
    const player = db.prepare(`SELECT id FROM players LIMIT 1`).get() as { id: number };
    db.prepare(
      `UPDATE players SET display_name_curated = 1, display_name = 'Curated Name', pitch_name = 'Curated' WHERE id = ?`,
    ).run(player.id);
    const lineup = db
      .prepare(`SELECT id FROM match_team_lineups LIMIT 1`)
      .get() as { id: number };
    db.prepare(
      `UPDATE match_team_lineups SET formation_curated = 1, formation = '3-5-2' WHERE id = ?`,
    ).run(lineup.id);
    db.close();

    await importBigSixSlice({
      client,
      dbPath: tmpDb,
      matchCount: 6,
    });

    assertGabriel(tmpDb, 're-import');
    assert(count(tmpDb, 'matches') === matches1, 're-import match count');
    assert(count(tmpDb, 'clubs') === clubs1, 're-import club count');
    assert(count(tmpDb, 'players') === players1, 're-import player count');
    assert(
      count(tmpDb, 'match_lineup_players') === lineupPlayers1,
      're-import lineup player count',
    );

    const db2 = openContentDb(tmpDb);
    const arsenalAfter = db2
      .prepare(`SELECT name FROM clubs WHERE api_football_id = 42`)
      .get() as { name: string };
    const playerAfter = db2
      .prepare(`SELECT display_name, pitch_name FROM players WHERE id = ?`)
      .get(player.id) as { display_name: string; pitch_name: string };
    const formationAfter = db2
      .prepare(`SELECT formation FROM match_team_lineups WHERE id = ?`)
      .get(lineup.id) as { formation: string };
    db2.close();

    assert(arsenalAfter.name === 'Arsenal FC', 'curated club name preserved');
    assert(playerAfter.display_name === 'Curated Name', 'curated player name preserved');
    assert(playerAfter.pitch_name === 'Curated', 'curated player pitch name preserved');
    assert(formationAfter.formation === '3-5-2', 'curated formation preserved');

    const kitDb = openContentDb(tmpDb);
    kitDb
      .prepare(
        `UPDATE match_team_lineups
         SET kit_curated = 1, player_primary = 'f7f4ea', player_border = 'c8102e',
             gk_primary = '22a34a', gk_border = '22a34a'
         WHERE id = ?`,
      )
      .run(lineup.id);
    kitDb.close();

    await importBigSixSlice({
      client,
      dbPath: tmpDb,
      matchCount: 6,
    });

    const kitAfterDb = openContentDb(tmpDb);
    const kitsAfter = kitAfterDb
      .prepare(
        `SELECT player_primary, player_border, gk_primary, gk_border, kit_curated
         FROM match_team_lineups WHERE id = ?`,
      )
      .get(lineup.id) as {
      player_primary: string | null;
      player_border: string | null;
      gk_primary: string | null;
      gk_border: string | null;
      kit_curated: number;
    };
    kitAfterDb.close();
    assert(kitsAfter.kit_curated === 1, 'kit curated flag survives re-import');
    assert(kitsAfter.player_primary === 'f7f4ea', 'curated kit primary survives re-import');
    assert(kitsAfter.gk_primary === '22a34a', 'curated keeper primary survives re-import');

    const nameDb = openContentDb(tmpDb);
    nameDb.prepare(`UPDATE players SET pitch_name = 'Old' WHERE api_football_id = 22224`).run();
    nameDb
      .prepare(
        `INSERT INTO player_aliases (player_id, alias, source, created_at)
         SELECT id, 'Stale', 'curated', 'x' FROM players WHERE api_football_id = 22224`,
      )
      .run();
    applyCuratedNames(nameDb);
    nameDb.close();
    assertGabriel(tmpDb, 'edited file');

    console.log('import smoke-test passed');
  } finally {
    for (const suffix of ['', '-wal', '-shm']) {
      const file = `${tmpDb}${suffix}`;
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
