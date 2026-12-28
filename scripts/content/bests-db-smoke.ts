/**
 * Personal bests storage tests against an in-memory database.
 * Usage: npm run content:bests-db-smoke
 */
import Database from 'better-sqlite3';

import {
  INSERT_LINEUP_RUN_SQL,
  LIST_TOP_LINEUP_RUNS_SQL,
  READ_SCHEMA_VERSION_SQL,
  TOP_LINEUP_RUNS_PARAMS,
  insertLineupRunParams,
  mapLineupRun,
  migrationSql,
  placeOfRun,
  type LineupRun,
  type LineupRunRow,
  type NewLineupRun,
} from '../../src/progress/queries';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function migrate(db: Database.Database): void {
  const row = db.prepare(READ_SCHEMA_VERSION_SQL).get() as { user_version: number };
  const sql = migrationSql(row.user_version);
  if (sql) {
    db.exec(sql);
  }
}

function openDb(): Database.Database {
  const db = new Database(':memory:');
  migrate(db);
  return db;
}

function run(overrides: Partial<NewLineupRun> = {}): NewLineupRun {
  return {
    mode: 'timed',
    matchApiFootballId: 1208029,
    homeClubName: 'Chelsea',
    awayClubName: 'Manchester City',
    kickoffUtc: '2024-08-18T15:30:00+00:00',
    score: 1000,
    durationMs: 60_000,
    foundCount: 10,
    hintsUsed: 2,
    finishedAt: 1_000,
    ...overrides,
  };
}

function top(db: Database.Database): LineupRun[] {
  return (db.prepare(LIST_TOP_LINEUP_RUNS_SQL).all(...TOP_LINEUP_RUNS_PARAMS) as LineupRunRow[]).map(
    mapLineupRun,
  );
}

function save(db: Database.Database, value: NewLineupRun): { id: number; place: number | null } {
  const result = db.prepare(INSERT_LINEUP_RUN_SQL).run(...insertLineupRunParams(value));
  const id = Number(result.lastInsertRowid);
  return { id, place: placeOfRun(top(db), id) };
}

function ids(db: Database.Database): string {
  return top(db)
    .map((entry) => entry.id)
    .join(',');
}

{
  const db = openDb();
  const version = db.prepare(READ_SCHEMA_VERSION_SQL).get() as { user_version: number };
  assert(version.user_version === 1, 'schema version is 1');

  const saved = save(db, run({ kickoffUtc: null }));
  assert(saved.place === 1, 'first run is #1');

  migrate(db);
  const [stored] = top(db);
  assert(stored !== undefined, 'migrating again keeps runs');
  assert(
    JSON.stringify(stored) === JSON.stringify({ id: saved.id, ...run({ kickoffUtc: null }) }),
    'a saved run reads back unchanged',
  );
  db.close();
}

{
  const db = openDb();
  const low = save(db, run({ score: 500 }));
  const high = save(db, run({ score: 1500 }));
  assert(high.place === 1, 'higher score ranks first');
  assert(ids(db) === `${high.id},${low.id}`, 'score order');
  db.close();
}

{
  const db = openDb();
  const gaveUp = save(db, run({ score: 2200, foundCount: 21, durationMs: 10_000 }));
  const finished = save(db, run({ score: 2200, foundCount: 22, durationMs: 300_000 }));
  assert(ids(db) === `${finished.id},${gaveUp.id}`, 'finished run wins a tie');
  db.close();
}

{
  const db = openDb();
  const slow = save(db, run({ durationMs: 90_000 }));
  const fast = save(db, run({ durationMs: 30_000 }));
  assert(ids(db) === `${fast.id},${slow.id}`, 'shorter duration wins a tie');
  db.close();
}

{
  const db = openDb();
  const later = save(db, run({ finishedAt: 2_000 }));
  const earlier = save(db, run({ finishedAt: 1_000 }));
  assert(ids(db) === `${earlier.id},${later.id}`, 'earlier run wins a tie');
  db.close();
}

{
  const db = openDb();
  const first = save(db, run());
  const second = save(db, run());
  assert(ids(db) === `${first.id},${second.id}`, 'lower id wins a full tie');
  assert(
    top(db).every((entry) => entry.matchApiFootballId === 1208029),
    'the same match can appear twice',
  );
  db.close();
}

{
  const db = openDb();
  for (let index = 0; index < 10; index += 1) {
    save(db, run({ score: 1000 + index * 50 }));
  }
  const outside = save(db, run({ score: 100 }));
  assert(outside.place === null, 'a run outside the top 10 has no place');
  const inside = save(db, run({ score: 1225 }));
  assert(inside.place === 6, `inside run is #6, got ${inside.place}`);
  assert(top(db).length === 10, 'only 10 runs are returned');
  const count = db.prepare('SELECT COUNT(*) AS count FROM lineup_runs').get() as {
    count: number;
  };
  assert(count.count === 12, 'runs outside the top 10 are kept');
  db.close();
}

console.log('content bests db smoke passed');
