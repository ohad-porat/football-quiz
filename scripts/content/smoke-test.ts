import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { initEmptyContentDb } from './db';
import {
  ensurePlayerAlias,
  upsertClub,
  upsertCompetition,
  upsertMatch,
  upsertMatchTeamLineup,
  upsertPlayer,
  upsertSeason,
} from './upserts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const tmpDb = path.join(os.tmpdir(), `football-quiz-smoke-${Date.now()}.sqlite`);

try {
  const db = initEmptyContentDb(tmpDb);

  const version = db
    .prepare(`SELECT value FROM content_meta WHERE key = 'schema_version'`)
    .get() as { value: string };
  assert(version.value === '4', 'schema version is 4');

  const lineupColumns = db.prepare(`PRAGMA table_info(match_team_lineups)`).all() as Array<{
    name: string;
  }>;
  for (const column of [
    'player_primary',
    'player_border',
    'gk_primary',
    'gk_border',
    'kit_curated',
  ]) {
    assert(
      lineupColumns.some((entry) => entry.name === column),
      `match_team_lineups has ${column}`,
    );
  }

  const competitionId = upsertCompetition(db, {
    apiFootballId: 39,
    name: 'Premier League',
    country: 'England',
    type: 'League',
  });
  assert(competitionId > 0, 'competition id');

  // Idempotent competition upsert
  const competitionId2 = upsertCompetition(db, {
    apiFootballId: 39,
    name: 'Premier League',
    country: 'England',
    type: 'League',
  });
  assert(competitionId2 === competitionId, 'competition upsert is stable');
  const competitionCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM competitions`).get() as { c: number }
  ).c;
  assert(competitionCount === 1, 'no duplicate competitions');

  upsertSeason(db, { competitionId, year: 2023 });

  const clubId = upsertClub(db, {
    apiFootballId: 42,
    name: 'Arsenal',
    shortName: 'Arsenal',
    code: 'ARS',
    country: 'England',
  });

  // Mark curated, then try to overwrite with a bad import name
  db.prepare(`UPDATE clubs SET name_curated = 1, name = 'Arsenal FC' WHERE id = ?`).run(
    clubId,
  );
  upsertClub(db, {
    apiFootballId: 42,
    name: 'WRONG NAME FROM API',
    shortName: 'WRONG',
    code: 'XXX',
    country: 'England',
    logoUrl: 'https://example.com/arsenal.png',
  });
  const club = db
    .prepare(`SELECT name, short_name, code, logo_url FROM clubs WHERE id = ?`)
    .get(clubId) as {
    name: string;
    short_name: string | null;
    code: string | null;
    logo_url: string | null;
  };
  assert(club.name === 'Arsenal FC', 'curated club name preserved');
  assert(club.short_name === 'Arsenal', 'curated short_name preserved');
  assert(club.code === 'ARS', 'curated code preserved');
  assert(club.logo_url === 'https://example.com/arsenal.png', 'logo still refreshes');

  const playerId = upsertPlayer(db, {
    apiFootballId: 1001,
    displayName: 'Bukayo Saka',
    pitchName: 'Saka',
    firstname: 'Bukayo',
    lastname: 'Saka',
  });
  db.prepare(
    `UPDATE players SET display_name_curated = 1, display_name = 'Saka', pitch_name = 'Saka' WHERE id = ?`,
  ).run(playerId);
  upsertPlayer(db, {
    apiFootballId: 1001,
    displayName: 'Bukayo Something Else',
    pitchName: 'Else',
    firstname: 'X',
    lastname: 'Y',
  });
  const player = db
    .prepare(`SELECT display_name, pitch_name, firstname, lastname FROM players WHERE id = ?`)
    .get(playerId) as {
    display_name: string;
    pitch_name: string;
    firstname: string | null;
    lastname: string | null;
  };
  assert(player.display_name === 'Saka', 'curated player display_name preserved');
  assert(player.pitch_name === 'Saka', 'curated player pitch_name preserved');
  assert(player.firstname === 'Bukayo', 'curated firstname preserved');
  assert(player.lastname === 'Saka', 'curated lastname preserved');

  const seasonId = upsertSeason(db, { competitionId, year: 2024 });
  const homeClubId = clubId;
  const awayClubId = upsertClub(db, {
    apiFootballId: 49,
    name: 'Chelsea',
    country: 'England',
  });
  const matchId = upsertMatch(db, {
    apiFootballId: 1208029,
    seasonId,
    homeClubId,
    awayClubId,
    status: 'FT',
  });
  const lineupId = upsertMatchTeamLineup(db, {
    matchId,
    clubId: homeClubId,
    formation: '4-3-3',
    playerPrimary: 'ef0107',
    playerBorder: 'ffffff',
    gkPrimary: '000000',
    gkBorder: 'ffffff',
  });
  db.prepare(
    `UPDATE match_team_lineups SET formation_curated = 1, formation = '3-5-2' WHERE id = ?`,
  ).run(lineupId);
  upsertMatchTeamLineup(db, {
    matchId,
    clubId: homeClubId,
    formation: '4-2-3-1',
    playerPrimary: 'ffffff',
    playerBorder: 'ef0107',
    gkPrimary: 'e9ff43',
    gkBorder: null,
  });
  const curatedLineup = db
    .prepare(
      `SELECT formation, player_primary, player_border, gk_primary, gk_border
       FROM match_team_lineups WHERE id = ?`,
    )
    .get(lineupId) as {
    formation: string;
    player_primary: string | null;
    player_border: string | null;
    gk_primary: string | null;
    gk_border: string | null;
  };
  assert(curatedLineup.formation === '3-5-2', 'curated formation preserved');
  assert(curatedLineup.player_primary === 'ffffff', 'kit primary refreshes when formation is curated');
  assert(curatedLineup.gk_border === null, 'missing keeper border stored as null');

  db.prepare(
    `UPDATE match_team_lineups
     SET formation_curated = 0, kit_curated = 1, player_primary = 'f7f4ea', player_border = 'c8102e',
         gk_primary = '22a34a', gk_border = '22a34a'
     WHERE id = ?`,
  ).run(lineupId);
  upsertMatchTeamLineup(db, {
    matchId,
    clubId: homeClubId,
    formation: '4-3-3',
    playerPrimary: 'e41e2c',
    playerBorder: 'e41e2c',
    gkPrimary: '23262b',
    gkBorder: '23262b',
  });
  const curatedKits = db
    .prepare(
      `SELECT formation, player_primary, player_border, gk_primary, gk_border, kit_curated
       FROM match_team_lineups WHERE id = ?`,
    )
    .get(lineupId) as {
    formation: string;
    player_primary: string | null;
    player_border: string | null;
    gk_primary: string | null;
    gk_border: string | null;
    kit_curated: number;
  };
  assert(curatedKits.kit_curated === 1, 'kit curated flag stays set');
  assert(curatedKits.player_primary === 'f7f4ea', 'curated kit primary preserved');
  assert(curatedKits.player_border === 'c8102e', 'curated kit border preserved');
  assert(curatedKits.gk_primary === '22a34a', 'curated keeper primary preserved');
  assert(curatedKits.formation === '4-3-3', 'uncurated formation still refreshes');

  ensurePlayerAlias(db, playerId, 'Saka', 'curated');
  ensurePlayerAlias(db, playerId, 'Saka', 'import'); // must not demote curated
  const curatedAlias = db
    .prepare(
      `SELECT source FROM player_aliases WHERE player_id = ? AND alias = ?`,
    )
    .get(playerId, 'Saka') as { source: string };
  assert(curatedAlias.source === 'curated', 'import must not demote curated alias');

  ensurePlayerAlias(db, playerId, 'Bukayo', 'import');
  ensurePlayerAlias(db, playerId, 'Bukayo', 'curated'); // promote import → curated
  const promotedAlias = db
    .prepare(
      `SELECT source FROM player_aliases WHERE player_id = ? AND alias = ?`,
    )
    .get(playerId, 'Bukayo') as { source: string };
  assert(promotedAlias.source === 'curated', 'curated promotes existing import alias');

  const aliasCount = (
    db
      .prepare(`SELECT COUNT(*) AS c FROM player_aliases WHERE player_id = ?`)
      .get(playerId) as { c: number }
  ).c;
  assert(aliasCount === 2, 'alias unique per player');

  db.close();
  console.log('content smoke-test passed');
} finally {
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${tmpDb}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
}
