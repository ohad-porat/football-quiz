/**
 * Offline validation smoke: shipped DB passes; empty/broken DBs fail.
 * No API key or network required.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { initEmptyContentDb, openContentDb } from './db';
import { applyCuratedKits } from './import/curated-kits';
import { applyCuratedNames } from './import/curated-names';
import { CONTENT_DB_PATH } from './paths';
import { validateContentDb } from './validate';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function withTempDb(prefix: string, run: (dbPath: string) => void): void {
  const tmpDb = path.join(os.tmpdir(), `${prefix}-${Date.now()}.sqlite`);
  try {
    run(tmpDb);
  } finally {
    for (const suffix of ['', '-wal', '-shm']) {
      const file = `${tmpDb}${suffix}`;
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }
  }
}

function main(): void {
  const shipped = validateContentDb(CONTENT_DB_PATH);
  assert(shipped.ok, `shipped DB should pass: ${shipped.issues.map((i) => i.message).join('; ')}`);
  assert(shipped.counts.matches === 15, 'shipped match count');
  assert(shipped.counts.clubs === 6, 'shipped club count');
  assert(shipped.spotChecks.length >= 3, 'spot-check at least 3 matches');
  assert(
    shipped.spotChecks.every((check) => check.ok),
    'spot-checks should pass on shipped DB',
  );

  withTempDb('football-quiz-validate-empty', (tmpDb) => {
    initEmptyContentDb(tmpDb).close();
    const empty = validateContentDb(tmpDb);
    assert(!empty.ok, 'empty DB should fail validation');
    assert(empty.issues.length > 0, 'empty DB should report issues');
  });

  withTempDb('football-quiz-validate-broken', (tmpDb) => {
    fs.copyFileSync(CONTENT_DB_PATH, tmpDb);
    const db = openContentDb(tmpDb);
    db.prepare(
      `DELETE FROM match_lineup_players
       WHERE id = (SELECT id FROM match_lineup_players LIMIT 1)`,
    ).run();
    db.prepare(
      `UPDATE match_team_lineups SET formation = NULL WHERE id = (
         SELECT id FROM match_team_lineups LIMIT 1
       )`,
    ).run();
    db.close();

    const broken = validateContentDb(tmpDb);
    assert(!broken.ok, 'broken DB should fail validation');
    assert(
      broken.issues.some((issue) => issue.code === 'lineup-size'),
      'missing starter should be reported',
    );
    assert(
      broken.issues.some((issue) => issue.code === 'missing-formation'),
      'missing formation should be reported',
    );
  });

  withTempDb('football-quiz-validate-wrong-club', (tmpDb) => {
    fs.copyFileSync(CONTENT_DB_PATH, tmpDb);
    const db = openContentDb(tmpDb);
    const lineup = db
      .prepare(
        `SELECT l.id, m.home_club_id, m.away_club_id
         FROM match_team_lineups l
         JOIN matches m ON m.id = l.match_id
         LIMIT 1`,
      )
      .get() as { id: number; home_club_id: number; away_club_id: number };
    const outsider = db
      .prepare(
        `SELECT id FROM clubs WHERE id NOT IN (?, ?) LIMIT 1`,
      )
      .get(lineup.home_club_id, lineup.away_club_id) as { id: number };
    db.prepare(`UPDATE match_team_lineups SET club_id = ? WHERE id = ?`).run(
      outsider.id,
      lineup.id,
    );
    db.close();

    const wrongClub = validateContentDb(tmpDb);
    assert(!wrongClub.ok, 'lineup for a club not in the match should fail');
    assert(
      wrongClub.issues.some((issue) => issue.code === 'lineup-club'),
      'wrong lineup club should be reported',
    );
  });

  withTempDb('football-quiz-validate-son-alias', (tmpDb) => {
    fs.copyFileSync(CONTENT_DB_PATH, tmpDb);
    const db = openContentDb(tmpDb);
    const son = db
      .prepare(`SELECT id FROM players WHERE display_name = 'Son Heung-Min'`)
      .get() as { id: number };
    db.prepare(`DELETE FROM player_aliases WHERE player_id = ? AND alias = 'Son'`).run(
      son.id,
    );
    db.close();

    const missingSon = validateContentDb(tmpDb);
    assert(!missingSon.ok, 'missing Son surname alias should fail');
    assert(
      missingSon.issues.some((issue) => issue.code === 'missing-alias'),
      'missing matchable surname alias should be reported',
    );
  });

  withTempDb('football-quiz-validate-kit-correction', (tmpDb) => {
    fs.copyFileSync(CONTENT_DB_PATH, tmpDb);
    const db = openContentDb(tmpDb);
    // A row curated with an older CURATED_KITS color.
    db.prepare(
      `UPDATE match_team_lineups SET player_primary = '123456'
       WHERE id = (SELECT id FROM match_team_lineups WHERE kit_curated = 1 LIMIT 1)`,
    ).run();
    applyCuratedKits(db);
    db.close();

    const corrected = validateContentDb(tmpDb);
    assert(corrected.ok, 'edited curated kit colors should reach an already curated DB');
  });

  withTempDb('football-quiz-validate-names', (tmpDb) => {
    fs.copyFileSync(CONTENT_DB_PATH, tmpDb);
    const db = openContentDb(tmpDb);
    db.prepare(`UPDATE players SET pitch_name = 'Old' WHERE api_football_id = 22224`).run();
    db.close();

    const stale = validateContentDb(tmpDb);
    assert(
      stale.issues.some((issue) => issue.code === 'name-mismatch'),
      'a name that differs from the names file should be reported',
    );

    const fixed = openContentDb(tmpDb);
    applyCuratedNames(fixed);
    fixed.close();
    assert(validateContentDb(tmpDb).ok, 'applying the names file should pass validation');
  });

  console.log('validate smoke-test passed');
}

main();
