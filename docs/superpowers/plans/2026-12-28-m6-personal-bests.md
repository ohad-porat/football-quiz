# M6 Personal Bests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Save Timed runs on the device, show a run's place on the finished pitch when it makes the top 10, and list the Timed top 10 on a Personal bests screen.

**Architecture:** `src/progress/` owns a separate `progress.sqlite` file and the `lineup_runs` SQL, shared with a Node smoke that uses `better-sqlite3`. `src/lineup/personal-bests.ts` decides which rounds are saved and builds the place line, with no database or UI code. The match screen saves on round end, and `src/app/bests.tsx` lists the top 10.

**Tech Stack:** TypeScript, Expo SDK 58, Expo Router, `expo-sqlite`, `better-sqlite3`, `tsx` smoke scripts.

**Spec:** `docs/superpowers/specs/2026-12-28-m6-personal-bests-design.md`

## Global Constraints

- One ticket. Work on branch `feat/m6-personal-bests`. Never commit to `main`.
- Runs live in `progress.sqlite`, table `lineup_runs`. Never write runs to `content.sqlite`.
- Save every Timed round with a score above 0, including Give up. Never save Unlimited or 0-point rounds.
- Keep every saved run. The top 10 is a query.
- Store `found_count`. A run is finished when `found_count` is 22.
- Order: highest score, finished before unfinished, shortest `duration_ms`, earliest `finished_at`, lowest `id`.
- Each run gets its own row, even for the same match.
- Place line: `New personal best!` for #1, `#N in your top 10` for 2 to 10, nothing otherwise.
- Home button: **Personal bests**, hint `Your top 10 runs`.
- Each row also shows players found and hints used, such as `18/22 players · 2 hints`. This was added after simulator testing, so the `BestRunRow` code below predates it.
- Screen title `Personal bests`, subtitle `Guess the Lineup · Timed top 10`.
- Empty: `No Timed runs yet. Play a Timed match to get on the board.`
- Load error: `Could not load personal bests.`
- A failed save leaves the finished pitch unchanged, with no place line.
- No new packages. No changes to `assets/content.sqlite`.
- The user does all click testing.
- Commit after wrap-up. No intermediate commits.

## File structure

| File | Responsibility |
|---|---|
| `src/content/types.ts`, `src/content/queries.ts` | Add `apiFootballId` to matches |
| `src/progress/queries.ts` (new) | Schema, migration SQL, insert and top 10 SQL, row mapping, place lookup |
| `src/progress/database.ts` (new) | Open and migrate `progress.sqlite` once |
| `src/progress/repository.ts` (new) | Save a run and return its place; list the top 10 |
| `src/lineup/personal-bests.ts` (new) | Build a run from a finished round, place line, row details |
| `src/app/lineup/[matchId].tsx` | Save on round end and show the place line |
| `src/components/BestRunRow.tsx` (new) | One top 10 row |
| `src/app/bests.tsx` (new) | Personal bests screen |
| `src/app/index.tsx` | **Personal bests** button |
| `scripts/content/bests-smoke.ts` (new) | Unit tests |
| `scripts/content/bests-db-smoke.ts` (new) | Database tests |
| `scripts/content/query-smoke.ts`, `scripts/content/random-smoke.ts` | Cover the new match field |
| `package.json`, `.github/workflows/ci.yml` | New smoke scripts |
| `PLAN.md`, `CHECKLIST.md` | Local progress notes and M6 boxes |

---

### Task 1: Match API-Football ID

**Files:**
- Modify: `src/content/types.ts`, `src/content/queries.ts`, `scripts/content/random-smoke.ts`
- Test: `scripts/content/query-smoke.ts`

**Interfaces:**
- Produces: `MatchSummary.apiFootballId: number`

- [ ] **Step 1: Write the failing test**

In `scripts/content/query-smoke.ts`, after the Manchester City assertion:

```ts
  assert(first?.apiFootballId === 1208029, 'match 1 carries its API-Football ID');
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run content:query-smoke`
Expected: FAIL with `match 1 carries its API-Football ID`.

- [ ] **Step 3: Add the field**

In `src/content/types.ts`, add to both `MatchSummary` and `MatchRow`, after `id`:

```ts
  apiFootballId: number;
```

In `src/content/queries.ts`, add to `MATCH_SELECT` after `m.id AS id,`:

```sql
  m.api_football_id AS apiFootballId,
```

In `mapMatch`, after `id: row.id,`:

```ts
    apiFootballId: row.apiFootballId,
```

In `scripts/content/random-smoke.ts`, add to the object returned by `match`, after `id,`:

```ts
    apiFootballId: 1000 + id,
```

- [ ] **Step 4: Run the checks**

```bash
npm run content:query-smoke
npm run content:random-smoke
npm run typecheck
```

Expected: all pass.

---

### Task 2: Progress schema and SQL

**Files:**
- Create: `src/progress/queries.ts`, `scripts/content/bests-db-smoke.ts`
- Modify: `package.json`, `.github/workflows/ci.yml`
- Test: `scripts/content/bests-db-smoke.ts`

**Interfaces:**
- Produces: `LINEUP_PLAYER_COUNT = 22`, `TOP_RUN_LIMIT = 10`
- Produces: `type NewLineupRun`, `type LineupRun = NewLineupRun & { id: number }`
- Produces: `READ_SCHEMA_VERSION_SQL: string`, `migrationSql(version: number): string | null`
- Produces: `INSERT_LINEUP_RUN_SQL: string`, `insertLineupRunParams(run: NewLineupRun): (string | number | null)[]`
- Produces: `LIST_TOP_LINEUP_RUNS_SQL: string`, `TOP_LINEUP_RUNS_PARAMS: (string | number)[]`
- Produces: `type LineupRunRow`, `mapLineupRun(row: LineupRunRow): LineupRun`
- Produces: `placeOfRun(top: readonly LineupRun[], id: number): number | null`

- [ ] **Step 1: Write the failing test**

Create `scripts/content/bests-db-smoke.ts`:

```ts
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
```

- [ ] **Step 2: Add the script and run it**

In `package.json` scripts, after `"content:finish-smoke"`:

```json
    "content:bests-db-smoke": "tsx scripts/content/bests-db-smoke.ts",
```

Run: `npm run content:bests-db-smoke`
Expected: FAIL because `src/progress/queries` does not exist.

- [ ] **Step 3: Write the queries**

Create `src/progress/queries.ts`:

```ts
import type { GameMode } from '../lineup/game-mode';

export const LINEUP_PLAYER_COUNT = 22;
export const TOP_RUN_LIMIT = 10;
export const PROGRESS_SCHEMA_VERSION = 1;

export type NewLineupRun = {
  mode: GameMode;
  matchApiFootballId: number;
  homeClubName: string;
  awayClubName: string;
  kickoffUtc: string | null;
  score: number;
  durationMs: number;
  foundCount: number;
  hintsUsed: number;
  finishedAt: number;
};

export type LineupRun = NewLineupRun & { id: number };

export type LineupRunRow = LineupRun;

export const READ_SCHEMA_VERSION_SQL = 'PRAGMA user_version';

const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS lineup_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL,
  match_api_football_id INTEGER NOT NULL,
  home_club_name TEXT NOT NULL,
  away_club_name TEXT NOT NULL,
  kickoff_utc TEXT,
  score INTEGER NOT NULL CHECK (score > 0),
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  found_count INTEGER NOT NULL CHECK (found_count BETWEEN 0 AND ${LINEUP_PLAYER_COUNT}),
  hints_used INTEGER NOT NULL CHECK (hints_used >= 0),
  finished_at INTEGER NOT NULL
);
PRAGMA user_version = ${PROGRESS_SCHEMA_VERSION};
`;

/** SQL that brings the progress database up to date, or null when it already is. */
export function migrationSql(version: number): string | null {
  return version < PROGRESS_SCHEMA_VERSION ? SCHEMA_V1_SQL : null;
}

export const INSERT_LINEUP_RUN_SQL = `
INSERT INTO lineup_runs (
  mode,
  match_api_football_id,
  home_club_name,
  away_club_name,
  kickoff_utc,
  score,
  duration_ms,
  found_count,
  hints_used,
  finished_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export function insertLineupRunParams(run: NewLineupRun): (string | number | null)[] {
  return [
    run.mode,
    run.matchApiFootballId,
    run.homeClubName,
    run.awayClubName,
    run.kickoffUtc,
    run.score,
    run.durationMs,
    run.foundCount,
    run.hintsUsed,
    run.finishedAt,
  ];
}

export const LIST_TOP_LINEUP_RUNS_SQL = `
SELECT
  id,
  mode,
  match_api_football_id AS matchApiFootballId,
  home_club_name AS homeClubName,
  away_club_name AS awayClubName,
  kickoff_utc AS kickoffUtc,
  score,
  duration_ms AS durationMs,
  found_count AS foundCount,
  hints_used AS hintsUsed,
  finished_at AS finishedAt
FROM lineup_runs
WHERE mode = ?
ORDER BY
  score DESC,
  (found_count = ${LINEUP_PLAYER_COUNT}) DESC,
  duration_ms ASC,
  finished_at ASC,
  id ASC
LIMIT ?
`;

export const TOP_LINEUP_RUNS_PARAMS: (string | number)[] = ['timed', TOP_RUN_LIMIT];

export function mapLineupRun(row: LineupRunRow): LineupRun {
  return {
    id: row.id,
    mode: row.mode,
    matchApiFootballId: row.matchApiFootballId,
    homeClubName: row.homeClubName,
    awayClubName: row.awayClubName,
    kickoffUtc: row.kickoffUtc,
    score: row.score,
    durationMs: row.durationMs,
    foundCount: row.foundCount,
    hintsUsed: row.hintsUsed,
    finishedAt: row.finishedAt,
  };
}

/** 1-based place of a run in the top list, or null when it is not there. */
export function placeOfRun(top: readonly LineupRun[], id: number): number | null {
  const index = top.findIndex((entry) => entry.id === id);
  return index === -1 ? null : index + 1;
}
```

- [ ] **Step 4: Run the test**

Run: `npm run content:bests-db-smoke`
Expected: `content bests db smoke passed`.

- [ ] **Step 5: Add it to CI**

In `.github/workflows/ci.yml`, in the `integration-tests` job after the `Content queries` step:

```yaml
      - name: Personal bests storage
        run: npm run content:bests-db-smoke
```

---

### Task 3: Personal bests rules

**Files:**
- Create: `src/lineup/personal-bests.ts`, `scripts/content/bests-smoke.ts`
- Modify: `package.json`, `.github/workflows/ci.yml`
- Test: `scripts/content/bests-smoke.ts`

**Interfaces:**
- Consumes: `MatchSummary.apiFootballId`, `NewLineupRun`, `LineupRun`, `LINEUP_PLAYER_COUNT`, `TOP_RUN_LIMIT`
- Produces: `buildLineupRun(input: FinishedRound): NewLineupRun | null`
- Produces: `placeLine(place: number | null): string | null`
- Produces: `bestRunDetails(run: LineupRun): string`

- [ ] **Step 1: Write the failing test**

Create `scripts/content/bests-smoke.ts`:

```ts
/**
 * Personal bests unit tests. No database.
 * Usage: npm run content:bests-smoke
 */
import type { MatchSummary } from '../../src/content/types';
import {
  bestRunDetails,
  buildLineupRun,
  placeLine,
  type FinishedRound,
} from '../../src/lineup/personal-bests';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const match: MatchSummary = {
  id: 1,
  apiFootballId: 1208029,
  kickoffUtc: '2024-08-18T15:30:00+00:00',
  seasonYear: 2024,
  homeClubName: 'Chelsea',
  awayClubName: 'Manchester City',
  homeGoals: 0,
  awayGoals: 2,
};

function players(count: number): Set<number> {
  return new Set(Array.from({ length: count }, (_, index) => index + 1));
}

function round(overrides: Partial<FinishedRound> = {}): FinishedRound {
  return {
    mode: 'timed',
    match,
    foundIds: players(22),
    hintedIds: new Set(),
    end: 'complete',
    startedAt: 10_000,
    endedAt: 130_000,
    ...overrides,
  };
}

const finished = buildLineupRun(round());
assert(finished !== null, 'a finished Timed round is saved');
assert(finished.mode === 'timed', 'mode is timed');
assert(finished.matchApiFootballId === 1208029, 'stores the API-Football ID');
assert(finished.homeClubName === 'Chelsea', 'stores the home team');
assert(finished.awayClubName === 'Manchester City', 'stores the away team');
assert(finished.kickoffUtc === match.kickoffUtc, 'stores the match date');
assert(finished.score === 2520, `finished score includes the bonus, got ${finished.score}`);
assert(finished.durationMs === 120_000, 'duration is the elapsed time');
assert(finished.foundCount === 22, 'stores the found count');
assert(finished.hintsUsed === 0, 'no hints');
assert(finished.finishedAt === 130_000, 'finished time is the end time');

const gaveUp = buildLineupRun(
  round({ end: 'gave-up', foundIds: players(5), hintedIds: new Set([1, 9]) }),
);
assert(gaveUp !== null, 'a Give up round above 0 is saved');
assert(gaveUp.score === 450, `Give up keeps name points only, got ${gaveUp.score}`);
assert(gaveUp.foundCount === 5, 'Give up stores the found count');
assert(gaveUp.hintsUsed === 2, 'counts every hint taken');

assert(
  buildLineupRun(round({ end: 'gave-up', foundIds: new Set() })) === null,
  'a 0-point Timed round is not saved',
);
assert(buildLineupRun(round({ mode: 'unlimited' })) === null, 'Unlimited is not saved');

const backwards = buildLineupRun(round({ startedAt: 5_000, endedAt: 4_000 }));
assert(backwards?.durationMs === 0, 'duration is never negative');

assert(placeLine(1) === 'New personal best!', '#1 copy');
assert(placeLine(3) === '#3 in your top 10', '#3 copy');
assert(placeLine(10) === '#10 in your top 10', '#10 copy');
assert(placeLine(11) === null, 'outside the top 10 has no copy');
assert(placeLine(null) === null, 'no place has no copy');

assert(
  bestRunDetails({ id: 1, ...finished }) === '2024-08-18 · 2:00',
  'finished row details',
);
assert(
  bestRunDetails({ id: 2, ...gaveUp }) === '2024-08-18 · 2:00 · Gave up',
  'Give up row details',
);

console.log('content bests smoke passed');
```

- [ ] **Step 2: Add the script and run it**

In `package.json` scripts, before `"content:bests-db-smoke"`:

```json
    "content:bests-smoke": "tsx scripts/content/bests-smoke.ts",
```

Run: `npm run content:bests-smoke`
Expected: FAIL because `src/lineup/personal-bests` does not exist.

- [ ] **Step 3: Write the rules**

Create `src/lineup/personal-bests.ts`:

```ts
import { formatMatchDate } from '../content/format';
import type { MatchSummary } from '../content/types';
import {
  LINEUP_PLAYER_COUNT,
  TOP_RUN_LIMIT,
  type LineupRun,
  type NewLineupRun,
} from '../progress/queries';
import type { GameMode } from './game-mode';
import { roundIsComplete, type RoundEnd } from './round-end';
import { formatElapsed, roundScore } from './score';

export type FinishedRound = {
  mode: GameMode;
  match: MatchSummary;
  foundIds: ReadonlySet<number>;
  hintedIds: ReadonlySet<number>;
  end: Exclude<RoundEnd, 'playing'>;
  startedAt: number;
  endedAt: number;
};

/** The run to save for a finished round, or null when it is not kept. */
export function buildLineupRun(round: FinishedRound): NewLineupRun | null {
  if (round.mode !== 'timed') {
    return null;
  }

  const durationMs = Math.max(0, round.endedAt - round.startedAt);
  const score = roundScore({
    mode: round.mode,
    found: [...round.foundIds].map((playerId) => ({
      hinted: round.hintedIds.has(playerId),
    })),
    completed: roundIsComplete(round.end),
    elapsedMs: durationMs,
  });
  if (score <= 0) {
    return null;
  }

  return {
    mode: round.mode,
    matchApiFootballId: round.match.apiFootballId,
    homeClubName: round.match.homeClubName,
    awayClubName: round.match.awayClubName,
    kickoffUtc: round.match.kickoffUtc,
    score,
    durationMs,
    foundCount: round.foundIds.size,
    hintsUsed: round.hintedIds.size,
    finishedAt: round.endedAt,
  };
}

export function placeLine(place: number | null): string | null {
  if (place === null || place < 1 || place > TOP_RUN_LIMIT) {
    return null;
  }
  return place === 1 ? 'New personal best!' : `#${place} in your top 10`;
}

export function bestRunDetails(run: LineupRun): string {
  const parts = [formatMatchDate(run.kickoffUtc), formatElapsed(run.durationMs)];
  if (run.foundCount < LINEUP_PLAYER_COUNT) {
    parts.push('Gave up');
  }
  return parts.join(' · ');
}
```

- [ ] **Step 4: Run the test**

Run: `npm run content:bests-smoke`
Expected: `content bests smoke passed`.

- [ ] **Step 5: Add it to CI**

In `.github/workflows/ci.yml`, in the `unit-tests` job after the `Finish` step:

```yaml
      - name: Personal bests
        run: npm run content:bests-smoke
```

---

### Task 4: App storage and saving on round end

**Files:**
- Create: `src/progress/database.ts`, `src/progress/repository.ts`
- Modify: `src/app/lineup/[matchId].tsx`

**Interfaces:**
- Consumes: everything from `src/progress/queries.ts`, `buildLineupRun`, `placeLine`
- Produces: `openProgressDatabase(): Promise<SQLiteDatabase>`
- Produces: `saveLineupRun(run: NewLineupRun): Promise<number | null>`
- Produces: `listTopLineupRuns(): Promise<LineupRun[]>`

- [ ] **Step 1: Open and migrate the database**

Create `src/progress/database.ts`:

```ts
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { READ_SCHEMA_VERSION_SQL, migrationSql } from './queries';

export const PROGRESS_DATABASE_NAME = 'progress.sqlite';

let opening: Promise<SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(PROGRESS_DATABASE_NAME);
  try {
    const row = await db.getFirstAsync<{ user_version: number }>(READ_SCHEMA_VERSION_SQL);
    const sql = migrationSql(row?.user_version ?? 0);
    if (sql) {
      await db.withTransactionAsync(() => db.execAsync(sql));
    }
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => {});
    throw error;
  }
}

/** One shared connection to the player's progress database. */
export function openProgressDatabase(): Promise<SQLiteDatabase> {
  if (!opening) {
    opening = openAndMigrate().catch((error: unknown) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}
```

- [ ] **Step 2: Add the repository**

Create `src/progress/repository.ts`:

```ts
import { openProgressDatabase } from './database';
import {
  INSERT_LINEUP_RUN_SQL,
  LIST_TOP_LINEUP_RUNS_SQL,
  TOP_LINEUP_RUNS_PARAMS,
  insertLineupRunParams,
  mapLineupRun,
  placeOfRun,
  type LineupRun,
  type LineupRunRow,
  type NewLineupRun,
} from './queries';

export async function listTopLineupRuns(): Promise<LineupRun[]> {
  const db = await openProgressDatabase();
  const rows = await db.getAllAsync<LineupRunRow>(LIST_TOP_LINEUP_RUNS_SQL, TOP_LINEUP_RUNS_PARAMS);
  return rows.map(mapLineupRun);
}

/** Saves a run and returns its place in the top 10, or null. */
export async function saveLineupRun(run: NewLineupRun): Promise<number | null> {
  const db = await openProgressDatabase();
  const result = await db.runAsync(INSERT_LINEUP_RUN_SQL, insertLineupRunParams(run));
  return placeOfRun(await listTopLineupRuns(), result.lastInsertRowId);
}
```

- [ ] **Step 3: Save from the match screen**

In `src/app/lineup/[matchId].tsx`, add these imports:

```ts
import { buildLineupRun, placeLine } from '@/lineup/personal-bests';
import { openProgressDatabase } from '@/progress/database';
import { saveLineupRun } from '@/progress/repository';
```

After the `endKey` state, add:

```ts
  const [bestPlace, setBestPlace] = useState<{ endedAt: number; place: number | null } | null>(
    null,
  );
```

After the `roundEndRef` effect, add:

```ts
  useEffect(() => {
    if (mode === 'timed' && placed) {
      // Ready before a background end. A failure is retried on save.
      void openProgressDatabase().catch(() => {});
    }
  }, [mode, placed]);
```

Replace `endRound` with:

```ts
  function endRound(
    next: Exclude<RoundEnd, 'playing'>,
    foundIds: ReadonlySet<number> = session.foundIds,
  ) {
    if (roundHasEnded(roundEndRef.current)) {
      return;
    }
    Keyboard.dismiss();
    const stamp = nowMs();
    setEndedAt(stamp);
    setNow(stamp);
    setOpenId(null);
    setGuessing((current) => {
      const base = current?.id === validId ? current : { id: validId, ...NOTHING_GUESSED };
      return { ...base, message: null };
    });
    roundEndRef.current = next;
    setRoundEnd(next);

    if (mode && match && liveStartedAt !== null) {
      const run = buildLineupRun({
        mode,
        match,
        foundIds,
        hintedIds,
        end: next,
        startedAt: liveStartedAt,
        endedAt: stamp,
      });
      if (run) {
        void saveLineupRun(run)
          .then((place) => setBestPlace({ endedAt: stamp, place }))
          .catch(() => {});
      }
    }
  }
```

In `handleSubmit`, pass the final found players:

```ts
    if (isComplete(outcome.foundIds, players)) {
      endRound('complete', outcome.foundIds);
    }
```

After `const clock = ...`, add:

```ts
  const finishPlace =
    roundOver && bestPlace !== null && bestPlace.endedAt === liveEndedAt
      ? placeLine(bestPlace.place)
      : null;
```

On `GuessBar`, replace the `message` prop:

```tsx
            message={roundOver ? finishPlace : session.message}
```

- [ ] **Step 4: Check types and lint**

```bash
npm run typecheck
npm run lint
```

Expected: both pass.

---

### Task 5: Personal bests screen

**Files:**
- Create: `src/components/BestRunRow.tsx`, `src/app/bests.tsx`
- Modify: `src/app/index.tsx`

**Interfaces:**
- Consumes: `listTopLineupRuns`, `LineupRun`, `bestRunDetails`

- [ ] **Step 1: Add the row**

Create `src/components/BestRunRow.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

import { bestRunDetails } from '@/lineup/personal-bests';
import type { LineupRun } from '@/progress/queries';
import { colors } from '@/theme/colors';

type BestRunRowProps = {
  rank: number;
  run: LineupRun;
};

export function BestRunRow({ rank, run }: BestRunRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rank}>{rank}</Text>
      <View style={styles.body}>
        <Text style={styles.title}>
          {run.homeClubName} vs {run.awayClubName}
        </Text>
        <Text style={styles.meta}>{bestRunDetails(run)}</Text>
      </View>
      <Text style={styles.score}>{run.score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rank: {
    width: 28,
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 26,
    color: colors.cream,
    textAlign: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
  meta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  score: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 26,
    color: colors.accent,
  },
});
```

- [ ] **Step 2: Add the screen**

Create `src/app/bests.tsx`:

```tsx
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BestRunRow } from '@/components/BestRunRow';
import type { LineupRun } from '@/progress/queries';
import { listTopLineupRuns } from '@/progress/repository';
import { colors } from '@/theme/colors';

type Board =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; runs: LineupRun[] };

function emptyCopy(board: Board): string {
  if (board.status === 'loading') {
    return 'Loading personal bests…';
  }
  if (board.status === 'error') {
    return 'Could not load personal bests.';
  }
  return 'No Timed runs yet. Play a Timed match to get on the board.';
}

export default function BestsScreen() {
  const [board, setBoard] = useState<Board>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void listTopLineupRuns()
      .then((runs) => {
        if (!cancelled) {
          setBoard({ status: 'ready', runs });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBoard({ status: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.heading}>Personal bests</Text>
      <Text style={styles.subtitle}>Guess the Lineup · Timed top 10</Text>
      <FlatList
        data={board.status === 'ready' ? board.runs : []}
        keyExtractor={(run) => String(run.id)}
        style={styles.listView}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>{emptyCopy(board)}</Text>}
        renderItem={({ item, index }) => <BestRunRow rank={index + 1} run={item} />}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
  },
  heading: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: colors.muted,
  },
  listView: {
    flex: 1,
  },
  list: {
    gap: 10,
    paddingBottom: 12,
  },
  empty: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    paddingVertical: 12,
  },
  back: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
```

- [ ] **Step 3: Add the Home button**

In `src/app/index.tsx`, after the **Guess the Lineup** `Pressable`:

```tsx
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, styles.secondary, pressed && styles.ctaPressed]}
          onPress={() => {
            router.push('/bests');
          }}
        >
          <Text style={styles.ctaLabel}>Personal bests</Text>
          <Text style={styles.ctaHint}>Your top 10 runs</Text>
        </Pressable>
```

Add to `styles`:

```ts
  secondary: {
    marginTop: 0,
  },
```

- [ ] **Step 4: Check types and lint**

```bash
npm run typecheck
npm run lint
```

Expected: both pass. If Expo Router typed routes complain about `/bests`, start the dev server once so `.expo/types` regenerates, then typecheck again.

---

### Task 6: Docs and checks

**Files:**
- Modify: `PLAN.md`, `CHECKLIST.md`

- [ ] **Step 1: Update `PLAN.md`**

In the locked decisions table, replace the Personal records row:

```md
| Personal records | Overall Timed top 10 of every Timed run above 0, including Give up. Unlimited has no top 10. Each future game gets its own board |
```

In the architecture diagram, replace `personal_runs → local SQLite (write)` with `lineup_runs → progress.sqlite (write)`, keeping the box width.

In section 4, replace flow step 8:

```md
8. Personal bests screen, opened from Home: Timed top 10 overall. Unlimited has no board. Each row shows rank, match, match date, time, score, and `Gave up` on unfinished rounds. The finished pitch shows the run's place when it makes the top 10.
```

In section 5, replace the **Local player progress** bullets:

```md
- `progress.sqlite`, separate from `content.sqlite`, which the app replaces on launch.
- `lineup_runs` — mode, match_api_football_id, home_club_name, away_club_name, kickoff_utc, score, duration_ms, found_count, hints_used, finished_at
- Every Timed run above 0 is kept. The top 10 is ordered by score, then 22/22 finishes, then shorter duration, then earlier run. Unlimited has no top 10.
- Future games get their own runs table and top 10.
```

In section 6, replace the M6 section:

```md
### M6 — Personal bests
- Persist Timed runs above 0; overall Timed top 10. Unlimited has no top 10.
- Place line on the finished pitch only when in the top 10.
- Personal bests screen, opened from Home.
- **Test:** force a few scores; order and place line correct; survives app restart.
```

In section 9, replace the Give up bullet:

```md
- Whether Give up in timed mode still writes a run: decided in M6. Any Timed run above 0 is saved and can make the top 10.
```

- [ ] **Step 2: Update `CHECKLIST.md`**

Replace the M6 section, leaving the boxes unticked until wrap-up:

```md
### M6 — Personal bests

- [ ] Persist Timed runs above 0 in `progress.sqlite`; overall Timed top 10. Unlimited has no top 10.
- [ ] Place line on the finished pitch only when in top 10.
- [ ] Personal bests screen from Home lists the Timed top 10.
- [ ] **Test:** force a few scores; order and place line correct; survives app restart.
```

- [ ] **Step 3: Run automated checks**

```bash
npm run content:bests-smoke
npm run content:bests-db-smoke
npm run content:query-smoke
npm run content:random-smoke
npm run content:finish-smoke
npm run content:score-smoke
npm run lint
npm run typecheck
```

Expected: all pass.

- [ ] **Step 4: Hand off for click testing**

Start or reload the iOS Simulator so the latest app is running, then stop. The user checks:

- Personal bests shows the empty message before any run.
- A few Timed rounds show the right place line and appear in the right order.
- A Give up round shows `Gave up` on the board.
- An Unlimited round and a 0-point Timed round add nothing.
- Runs are still there after restarting the app.

---

### Task 7: Wrap-up

Do not start this task until the user has click-tested Task 6.

- [ ] **Step 1:** Run a Bugbot review of the branch diff. Report findings in chat only.
- [ ] **Step 2:** Stop. The user decides what to fix.
- [ ] **Step 3:** After fixes, or a decision to ship as-is, tick the M6 boxes in `CHECKLIST.md`. Then commit, push, and open a PR into `main` when the user asks.
- [ ] **Step 4:** Wait until CI is green. Do not merge until the user confirms.

## Out of scope for this plan

- A game switcher on the Personal bests screen.
- An Unlimited board.
- Per-match bests.
- Clearing personal runs.
- Reopening a finished pitch after the app is killed.
- Online leaderboards.
