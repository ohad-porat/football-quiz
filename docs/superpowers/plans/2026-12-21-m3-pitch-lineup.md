# M3 Pitch UI + Lineup Reveal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read both lineups for a picked match, place 22 slots on one vertical pitch, and let the player reveal names for layout QA. No guessing.

**Architecture:** `src/content/` owns shared lineup SQL and typed reads. `src/lineup/` owns grid parsing, formation fallback, and pitch coordinates, with no React imports. Node smokes run the same SQL with `better-sqlite3`. The match screen loads lineups, places slots, and in M3.1 shows a readout; M3.2 draws the pitch.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript strict, `expo-sqlite` ~58.0.19, existing `better-sqlite3` for Node smokes.

**Spec:** `docs/superpowers/specs/2026-12-21-m3-pitch-lineup-design.md`

## Global Constraints

- Start from `main` after the M3 spec, this plan, and the `PLAN.md` ticket split are on `main`. Never commit M3 work to `main`.
- Two tickets / two PRs: **M3.1** on `feat/m3.1-lineup-placement`, then **M3.2** on `feat/m3.2-pitch-reveal`.
- App is offline-first. Do not call API-Football from the app.
- Screens live in `src/app/`. SQL and DB reads live in `src/content/`. Placement lives in `src/lineup/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Do not create or edit `ios/` or `android/`.
- Do not change `scripts/content/schema.sql` or `assets/content.sqlite`.
- Pitch: one vertical pitch. Home at the bottom attacking up. Away at the top attacking down. Keepers at each end.
- Slots: blank markers. No names and no shirt numbers until reveal.
- Reveal copy is exact: `Reveal names` / `Hide names`. Visible on the M3 match screen in all builds.
- Placement: use API grid `row:col` when every starter on a side has a usable grid. Otherwise place that whole side from the formation string. Missing or invalid formation falls back to `4-4-2`.
- Pitch coordinates: `x = 0` screen left, `x = 1` screen right, `y = 0` top, `y = 1` bottom.
- Skip guessing, matcher, hints, scoring, timer, give up, and personal bests.
- Agent runs lint, typecheck, and Node smokes, then starts or reloads the iOS Simulator. The user does all click testing.
- Before each ticket is done: `npx expo lint`, `npx tsc --noEmit`, and `npm run typecheck`. Also run `npm run content:lineup-smoke` once that script exists.
- Do not tick `CHECKLIST.md` M3 checkboxes until the matching PR merges.
- Commit only when the user has asked to execute this plan.

## File map

| Path | Responsibility |
|---|---|
| `src/content/types.ts` | Add `LineupPlayer`, `TeamLineup`, `MatchLineups`, lineup row types |
| `src/content/queries.ts` | Lineup SQL + row mapping. No DB driver imports |
| `src/content/repository.ts` | `getMatchLineups` for the app |
| `scripts/content/node-repository.ts` | `getMatchLineups` for Node smokes |
| `src/lineup/types.ts` | `GridPoint`, `PlacedSlot`, `PlacedMatch` |
| `src/lineup/parse-grid.ts` | Parse usable `row:col` |
| `src/lineup/formation.ts` | Parse formation lines; default `4-4-2` |
| `src/lineup/place.ts` | Place one side, then map home/away onto the shared pitch |
| `scripts/content/lineup-smoke.ts` | M3.1 Node tests against the shipped DB |
| `src/app/lineup/[matchId].tsx` | M3.1 readout, then M3.2 pitch |
| `src/components/LineupReadout.tsx` | Temporary M3.1 22-slot readout |
| `src/components/PitchView.tsx` | M3.2 pitch + markers |
| `src/components/PitchSlot.tsx` | One blank / revealed marker |
| `package.json` / `.github/workflows/ci.yml` | `content:lineup-smoke` |

`queries.ts` and every `src/lineup/` file must not import `expo-sqlite`, `better-sqlite3`, or React.

### Locked placement constants

```ts
export const X_INSET = 0.1;
export const Y_GOAL_INSET = 0.08;
export const Y_HALFWAY_INSET = 0.08;
```

Home half: `y` from `0.5 + Y_HALFWAY_INSET` (attack) to `1 - Y_GOAL_INSET` (keeper).  
Away half: `y` from `Y_GOAL_INSET` (keeper) to `0.5 - Y_HALFWAY_INSET` (attack).  
`x` maps team-left `0` to `X_INSET` and team-right `1` to `1 - X_INSET`. Away mirrors `x`.

---

## M3.1 — Lineup read + slot placement

### Task 1: Branch

**Files:** none

**Interfaces:**
- Consumes: `main` with M3 docs
- Produces: branch `feat/m3.1-lineup-placement`

- [ ] **Step 1: Create the M3.1 branch from main**

```bash
git checkout main
git pull
git checkout -b feat/m3.1-lineup-placement
```

---

### Task 2: Lineup types, SQL, and reads

**Files:**
- Modify: `src/content/types.ts`
- Modify: `src/content/queries.ts`
- Modify: `src/content/repository.ts`
- Modify: `scripts/content/node-repository.ts`
- Create: `scripts/content/lineup-smoke.ts`
- Modify: `package.json`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: existing content DB open path and `better-sqlite3` smoke pattern
- Produces:
  - `getMatchLineups(db, matchId): MatchLineups | null`
  - `MatchLineups { matchId, home: TeamLineup, away: TeamLineup }`
  - `TeamLineup { clubName, formation, players }` with `players` ordered by `sortOrder`
  - `LineupPlayer { playerId, displayName, shirtNumber, grid, sortOrder }`

- [ ] **Step 1: Write the failing smoke**

Add to `package.json` scripts:

```json
"content:lineup-smoke": "tsx scripts/content/lineup-smoke.ts"
```

Create `scripts/content/lineup-smoke.ts`:

```ts
/**
 * Lineup read + placement smoke against the shipped slice.
 * Usage: npm run content:lineup-smoke
 */
import { CONTENT_DB_PATH } from './paths';
import { openContentDb } from './db';
import { getMatchLineups, listMatches } from './node-repository';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const db = openContentDb(CONTENT_DB_PATH);

try {
  const matches = listMatches(db);
  assert(matches.length === 15, 'slice still has 15 matches');

  for (const match of matches) {
    const lineups = getMatchLineups(db, match.id);
    assert(lineups !== null, `match ${match.id} has lineups`);
    assert(lineups.home.players.length === 11, `match ${match.id} home has 11`);
    assert(lineups.away.players.length === 11, `match ${match.id} away has 11`);
    assert(
      lineups.home.players.every((player, index) => player.sortOrder === index),
      `match ${match.id} home ordered by sortOrder`,
    );
  }

  const first = getMatchLineups(db, 1);
  assert(first !== null, 'match 1 lineups exist');
  assert(first.home.clubName === 'Chelsea', 'match 1 home is Chelsea');
  assert(first.away.clubName === 'Manchester City', 'match 1 away is Manchester City');
  assert(first.home.formation === '4-2-3-1', 'Chelsea formation');
  assert(first.away.formation === '3-2-4-1', 'City formation');
  assert(first.home.players[0]?.grid === '1:1', 'Chelsea keeper grid');
  assert(first.away.players[0]?.grid === '1:1', 'City keeper grid');
  assert(first.home.players[0]?.displayName === 'Robert Sánchez', 'Chelsea keeper name');

  assert(getMatchLineups(db, 9999) === null, 'missing match returns null');

  console.log('content lineup smoke passed');
} finally {
  db.close();
}
```

- [ ] **Step 2: Run the smoke and confirm it fails**

```bash
npm run content:lineup-smoke
```

Expected: FAIL because `getMatchLineups` is not exported.

- [ ] **Step 3: Add types**

Append to `src/content/types.ts`:

```ts
export type LineupPlayer = {
  playerId: number;
  displayName: string;
  shirtNumber: number | null;
  grid: string | null;
  sortOrder: number;
};

export type TeamLineup = {
  clubName: string;
  formation: string | null;
  players: LineupPlayer[];
};

export type MatchLineups = {
  matchId: number;
  home: TeamLineup;
  away: TeamLineup;
};

export type MatchClubIdsRow = {
  homeClubId: number;
  awayClubId: number;
};

export type LineupSideRow = {
  clubId: number;
  clubName: string;
  formation: string | null;
};

export type LineupPlayerRow = {
  clubId: number;
  playerId: number;
  displayName: string;
  shirtNumber: number | null;
  grid: string | null;
  sortOrder: number;
};
```

- [ ] **Step 4: Add SQL and mapping**

Append to `src/content/queries.ts` and extend the type import from `./types`:

```ts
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
  l.formation AS formation
FROM match_team_lineups l
JOIN clubs c ON c.id = l.club_id
WHERE l.match_id = ?
`;

export const LIST_MATCH_LINEUP_PLAYERS_SQL = `
SELECT
  l.club_id AS clubId,
  p.id AS playerId,
  p.display_name AS displayName,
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
      players: homePlayers,
    },
    away: {
      clubName: awaySide.clubName,
      formation: awaySide.formation,
      players: awayPlayers,
    },
  };
}
```

- [ ] **Step 5: Implement both repositories**

Add to `src/content/repository.ts`:

```ts
export async function getMatchLineups(
  db: SQLiteDatabase,
  matchId: number,
): Promise<MatchLineups | null> {
  const clubIds = await db.getFirstAsync<MatchClubIdsRow>(GET_MATCH_CLUB_IDS_SQL, [
    matchId,
  ]);
  if (!clubIds) {
    return null;
  }

  const sides = await db.getAllAsync<LineupSideRow>(LIST_MATCH_LINEUP_SIDES_SQL, [
    matchId,
  ]);
  const players = await db.getAllAsync<LineupPlayerRow>(
    LIST_MATCH_LINEUP_PLAYERS_SQL,
    [matchId],
  );
  return buildMatchLineups(matchId, clubIds, sides, players);
}
```

Import the new SQL helpers and types in that file.

Add the same function to `scripts/content/node-repository.ts` using `better-sqlite3`:

```ts
export function getMatchLineups(
  db: Database.Database,
  matchId: number,
): MatchLineups | null {
  const clubIds = db.prepare(GET_MATCH_CLUB_IDS_SQL).get(matchId) as
    | MatchClubIdsRow
    | undefined;
  if (!clubIds) {
    return null;
  }

  const sides = db.prepare(LIST_MATCH_LINEUP_SIDES_SQL).all(matchId) as LineupSideRow[];
  const players = db
    .prepare(LIST_MATCH_LINEUP_PLAYERS_SQL)
    .all(matchId) as LineupPlayerRow[];
  return buildMatchLineups(matchId, clubIds, sides, players);
}
```

- [ ] **Step 6: Run the smoke and confirm the read asserts pass**

```bash
npm run content:lineup-smoke
```

Expected: PASS and print `content lineup smoke passed`.

- [ ] **Step 7: Add CI**

In `.github/workflows/ci.yml`, after the Random picker smoke step:

```yaml
      - name: Lineup placement smoke
        run: npm run content:lineup-smoke
```

- [ ] **Step 8: Commit**

```bash
git add src/content/types.ts src/content/queries.ts src/content/repository.ts scripts/content/node-repository.ts scripts/content/lineup-smoke.ts package.json .github/workflows/ci.yml
git commit -m "$(cat <<'EOF'
Add typed match lineup reads and a Node smoke against the shipped slice.

EOF
)"
```

---

### Task 3: Grid parse and formation parse

**Files:**
- Create: `src/lineup/parse-grid.ts`
- Create: `src/lineup/formation.ts`
- Modify: `scripts/content/lineup-smoke.ts`

**Interfaces:**
- Consumes: raw `grid` and `formation` strings from `LineupPlayer` / `TeamLineup`
- Produces:
  - `parseGrid(grid: string | null): { row: number; col: number } | null`
  - `parseFormationLines(formation: string | null): number[]` — outfield line sizes summing to 10
  - `DEFAULT_FORMATION_LINES = [4, 4, 2]`

- [ ] **Step 1: Add failing parse asserts to the smoke**

Add these imports to `scripts/content/lineup-smoke.ts`:

```ts
import { parseFormationLines } from '../../src/lineup/formation';
import { parseGrid } from '../../src/lineup/parse-grid';
```

Then add before the final `console.log`:

```ts
  assert(parseGrid('2:4')?.row === 2 && parseGrid('2:4')?.col === 4, 'parse 2:4');
  assert(parseGrid('1:1')?.row === 1, 'parse 1:1');
  assert(parseGrid(null) === null, 'null grid');
  assert(parseGrid('') === null, 'empty grid');
  assert(parseGrid('2') === null, 'missing colon');
  assert(parseGrid('a:b') === null, 'non-numeric grid');
  assert(parseGrid('0:1') === null, 'row must be >= 1');

  assert(
    parseFormationLines('4-2-3-1').join('-') === '4-2-3-1',
    'parse 4-2-3-1',
  );
  assert(parseFormationLines('4-3-3').join('-') === '4-3-3', 'parse 4-3-3');
  assert(parseFormationLines('3-2-4-1').join('-') === '3-2-4-1', 'parse 3-2-4-1');
  assert(parseFormationLines(null).join('-') === '4-4-2', 'null formation defaults');
  assert(parseFormationLines('4-4').join('-') === '4-4-2', 'short formation defaults');
  assert(parseFormationLines('abc').join('-') === '4-4-2', 'invalid formation defaults');
```

- [ ] **Step 2: Run the smoke and confirm it fails**

```bash
npm run content:lineup-smoke
```

Expected: FAIL with cannot find module `parse-grid` / `formation`.

- [ ] **Step 3: Implement the parsers**

Create `src/lineup/parse-grid.ts`:

```ts
export type GridPoint = {
  row: number;
  col: number;
};

const GRID_PATTERN = /^(\d+):(\d+)$/;

export function parseGrid(grid: string | null): GridPoint | null {
  if (grid === null) {
    return null;
  }

  const match = GRID_PATTERN.exec(grid.trim());
  if (!match) {
    return null;
  }

  const row = Number(match[1]);
  const col = Number(match[2]);
  if (row < 1 || col < 1) {
    return null;
  }

  return { row, col };
}
```

Create `src/lineup/formation.ts`:

```ts
export const DEFAULT_FORMATION_LINES = [4, 4, 2];

export function parseFormationLines(formation: string | null): number[] {
  if (formation === null) {
    return [...DEFAULT_FORMATION_LINES];
  }

  const parts = formation
    .trim()
    .split('-')
    .map((part) => Number(part));

  if (
    parts.length < 2 ||
    parts.some((part) => !Number.isInteger(part) || part < 1) ||
    parts.reduce((sum, part) => sum + part, 0) !== 10
  ) {
    return [...DEFAULT_FORMATION_LINES];
  }

  return parts;
}
```

- [ ] **Step 4: Run the smoke and confirm it passes**

```bash
npm run content:lineup-smoke
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lineup/parse-grid.ts src/lineup/formation.ts scripts/content/lineup-smoke.ts
git commit -m "$(cat <<'EOF'
Parse lineup grids and formation strings for slot placement.

EOF
)"
```

---

### Task 4: Place slots on the shared pitch

**Files:**
- Create: `src/lineup/types.ts`
- Create: `src/lineup/place.ts`
- Modify: `scripts/content/lineup-smoke.ts`

**Interfaces:**
- Consumes: `MatchLineups`, `parseGrid`, `parseFormationLines`
- Produces:
  - `placeMatchLineups(lineups: MatchLineups): PlacedMatch`
  - `PlacedSlot { playerId, displayName, sortOrder, source, row, col, x, y }`
  - `PlacedMatch { home: PlacedSlot[]; away: PlacedSlot[] }`
  - `source` is `'grid'` or `'formation'`

- [ ] **Step 1: Add failing placement asserts**

Add this import to `scripts/content/lineup-smoke.ts`:

```ts
import { placeMatchLineups } from '../../src/lineup/place';
```

Append to the smoke, before `console.log`:

```ts
  const placed = placeMatchLineups(first);
  assert(placed.home.length === 11 && placed.away.length === 11, '22 placed slots');
  assert(placed.home.every((slot) => slot.source === 'grid'), 'Chelsea uses grid');
  assert(placed.away.every((slot) => slot.source === 'grid'), 'City uses grid');

  const homeKeeper = placed.home.find((slot) => slot.row === 1);
  const awayKeeper = placed.away.find((slot) => slot.row === 1);
  assert(homeKeeper !== undefined && homeKeeper.y > 0.5, 'home keeper in bottom half');
  assert(awayKeeper !== undefined && awayKeeper.y < 0.5, 'away keeper in top half');
  assert(
    homeKeeper !== undefined && Math.abs(homeKeeper.x - 0.5) < 0.001,
    'home keeper is centered',
  );
  assert(
    awayKeeper !== undefined && Math.abs(awayKeeper.x - 0.5) < 0.001,
    'away keeper is centered',
  );

  const homeLeft = placed.home.find((slot) => slot.displayName === 'Marc Cucurella');
  const homeRight = placed.home.find((slot) => slot.displayName === 'Malo Gusto');
  assert(homeLeft !== undefined && homeRight !== undefined, 'Chelsea full-backs present');
  assert(homeLeft.x < homeRight.x, 'home left-back is screen-left of home right-back');

  const awayLeft = placed.away.find((slot) => slot.displayName === 'Joško Gvardiol');
  const awayRight = placed.away.find((slot) => slot.displayName === 'Manuel Akanji');
  assert(awayLeft !== undefined && awayRight !== undefined, 'City wide defenders present');
  assert(awayLeft.x > awayRight.x, 'away left-back is screen-right of away right-back');
  assert(homeLeft.x < 0.5 && awayLeft.x > 0.5, 'left-backs sit on opposite screen sides');

  const missingGridHome = {
    ...first,
    home: {
      ...first.home,
      players: first.home.players.map((player, index) =>
        index === 3 ? { ...player, grid: null } : player,
      ),
    },
  };
  const fallbackPlaced = placeMatchLineups(missingGridHome);
  assert(
    fallbackPlaced.home.every((slot) => slot.source === 'formation'),
    'one missing home grid falls the whole home side back to formation',
  );
  assert(
    fallbackPlaced.away.every((slot) => slot.source === 'grid'),
    'away stays on the grid path',
  );
  const fallbackKeeper = fallbackPlaced.home.find((slot) => slot.sortOrder === 0);
  assert(fallbackKeeper !== undefined && fallbackKeeper.row === 1, 'fallback keeper row 1');
  assert(
    Math.abs((fallbackKeeper?.x ?? 0) - 0.5) < 0.001,
    'fallback keeper is centered',
  );

  const invalidFormation = {
    ...missingGridHome,
    home: { ...missingGridHome.home, formation: 'nope' },
  };
  const defaulted = placeMatchLineups(invalidFormation);
  const defaultRows = new Set(defaulted.home.map((slot) => slot.row));
  assert(defaultRows.has(1) && defaultRows.has(4), 'invalid formation uses 4-4-2 rows');
```

- [ ] **Step 2: Run the smoke and confirm it fails**

```bash
npm run content:lineup-smoke
```

Expected: FAIL because `placeMatchLineups` is missing.

- [ ] **Step 3: Add placement types**

Create `src/lineup/types.ts`:

```ts
export type PlacementSource = 'grid' | 'formation';

export type PlacedSlot = {
  playerId: number;
  displayName: string;
  sortOrder: number;
  source: PlacementSource;
  row: number;
  col: number;
  x: number;
  y: number;
};

export type PlacedMatch = {
  home: PlacedSlot[];
  away: PlacedSlot[];
};
```

- [ ] **Step 4: Implement placement**

Create `src/lineup/place.ts`:

```ts
import type { LineupPlayer, MatchLineups, TeamLineup } from '../content/types';

import { parseFormationLines } from './formation';
import { parseGrid } from './parse-grid';
import type { PlacedMatch, PlacedSlot, PlacementSource } from './types';

export const X_INSET = 0.1;
export const Y_GOAL_INSET = 0.08;
export const Y_HALFWAY_INSET = 0.08;

type TeamPoint = {
  player: LineupPlayer;
  row: number;
  col: number;
  colNorm: number;
};

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function xFromColNorm(colNorm: number, mirror: boolean): number {
  const directed = mirror ? 1 - colNorm : colNorm;
  return lerp(X_INSET, 1 - X_INSET, directed);
}

function yFromRowNorm(rowNorm: number, side: 'home' | 'away'): number {
  if (side === 'home') {
    return lerp(1 - Y_GOAL_INSET, 0.5 + Y_HALFWAY_INSET, rowNorm);
  }
  return lerp(Y_GOAL_INSET, 0.5 - Y_HALFWAY_INSET, rowNorm);
}

function rowNorm(row: number, minRow: number, maxRow: number): number {
  if (maxRow === minRow) {
    return 0;
  }
  return (row - minRow) / (maxRow - minRow);
}

function gridPoints(players: LineupPlayer[]): TeamPoint[] | null {
  const parsed = players.map((player) => {
    const grid = parseGrid(player.grid);
    return grid ? { player, row: grid.row, col: grid.col } : null;
  });

  if (parsed.some((point) => point === null)) {
    return null;
  }

  const points = parsed.filter(
    (point): point is { player: LineupPlayer; row: number; col: number } =>
      point !== null,
  );

  const colsByRow = new Map<number, number[]>();
  for (const point of points) {
    const cols = colsByRow.get(point.row) ?? [];
    cols.push(point.col);
    colsByRow.set(point.row, cols);
  }

  return points.map((point) => {
    const cols = colsByRow.get(point.row) ?? [point.col];
    const minCol = Math.min(...cols);
    const maxCol = Math.max(...cols);
    return {
      ...point,
      colNorm: maxCol === minCol ? 0.5 : (point.col - minCol) / (maxCol - minCol),
    };
  });
}

function formationPoints(team: TeamLineup): TeamPoint[] {
  const lines = parseFormationLines(team.formation);
  const ordered = [...team.players].sort((a, b) => a.sortOrder - b.sortOrder);
  const keeper = ordered[0];
  const points: TeamPoint[] = [
    { player: keeper, row: 1, col: 1, colNorm: 0.5 },
  ];

  let cursor = 1;
  lines.forEach((count, lineIndex) => {
    const linePlayers = ordered.slice(cursor, cursor + count);
    cursor += count;
    linePlayers.forEach((player, indexFromRight) => {
      const indexFromLeft = count - 1 - indexFromRight;
      points.push({
        player,
        row: lineIndex + 2,
        col: indexFromLeft + 1,
        colNorm: count === 1 ? 0.5 : indexFromLeft / (count - 1),
      });
    });
  });

  return points;
}

function placeSide(team: TeamLineup, side: 'home' | 'away'): PlacedSlot[] {
  const grid = gridPoints(team.players);
  const source: PlacementSource = grid ? 'grid' : 'formation';
  const points = grid ?? formationPoints(team);
  const rows = points.map((point) => point.row);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);
  const mirror = side === 'away';

  return points
    .map((point) => ({
      playerId: point.player.playerId,
      displayName: point.player.displayName,
      sortOrder: point.player.sortOrder,
      source,
      row: point.row,
      col: point.col,
      x: xFromColNorm(point.colNorm, mirror),
      y: yFromRowNorm(rowNorm(point.row, minRow, maxRow), side),
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function placeMatchLineups(lineups: MatchLineups): PlacedMatch {
  return {
    home: placeSide(lineups.home, 'home'),
    away: placeSide(lineups.away, 'away'),
  };
}
```

Use the relative import `../content/types` so `tsx` and the app both resolve it. Do not use `@/` inside `src/lineup/`.

- [ ] **Step 5: Run the smoke and confirm it passes**

```bash
npm run content:lineup-smoke
```

Expected: PASS.

Also run:

```bash
npx tsc --noEmit
```

Expected: PASS. `tsconfig.json` excludes `scripts/`, so the smoke itself is not typechecked; `src/lineup/` is.

- [ ] **Step 6: Commit**

```bash
git add src/lineup/types.ts src/lineup/place.ts scripts/content/lineup-smoke.ts
git commit -m "$(cat <<'EOF'
Place both lineups on a shared vertical pitch from grid or formation.

EOF
)"
```

---

### Task 5: M3.1 match readout

**Files:**
- Create: `src/components/LineupReadout.tsx`
- Modify: `src/app/lineup/[matchId].tsx`

**Interfaces:**
- Consumes: `getMatch`, `getMatchLineups`, `placeMatchLineups`
- Produces: match screen that keeps the M2 header and lists 22 placed slots

- [ ] **Step 1: Add the readout component**

Create `src/components/LineupReadout.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

import type { TeamLineup } from '@/content/types';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  team: TeamLineup;
  slots: PlacedSlot[];
};

export function LineupReadout({ team, slots }: Props) {
  const byPlayerId = new Map(team.players.map((player) => [player.playerId, player]));

  return (
    <View style={styles.block}>
      <Text style={styles.heading}>
        {team.clubName} · {team.formation ?? 'unknown formation'}
      </Text>
      {slots.map((slot) => {
        const player = byPlayerId.get(slot.playerId);
        return (
          <Text key={slot.playerId} style={styles.row}>
            {slot.displayName} · {player?.grid ?? 'none'} · {slot.row}:{slot.col} ·{' '}
            {slot.source}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: 4,
  },
  heading: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
    marginBottom: 4,
  },
  row: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
});
```

- [ ] **Step 2: Load lineups on the match screen**

Replace `src/app/lineup/[matchId].tsx` with:

```tsx
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LineupReadout } from '@/components/LineupReadout';
import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { getMatch, getMatchLineups } from '@/content/repository';
import type { MatchLineups, MatchSummary } from '@/content/types';
import { placeMatchLineups } from '@/lineup/place';
import type { PlacedMatch } from '@/lineup/types';
import { colors } from '@/theme/colors';

type LoadedMatch = {
  id: number;
  match: MatchSummary | null;
  lineups: MatchLineups | null;
  placed: PlacedMatch | null;
};

export default function MatchScreen() {
  const db = useSQLiteContext();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const validId = Number.isInteger(parsedId) ? parsedId : null;
  const [loaded, setLoaded] = useState<LoadedMatch | null>(null);

  useEffect(() => {
    if (validId === null) {
      return;
    }

    let cancelled = false;
    void Promise.all([getMatch(db, validId), getMatchLineups(db, validId)])
      .then(([match, lineups]) => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match,
            lineups,
            placed: lineups ? placeMatchLineups(lineups) : null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match: null,
            lineups: null,
            placed: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, validId]);

  const current = validId === null ? null : loaded?.id === validId ? loaded : undefined;
  const match = current === undefined ? undefined : current === null ? null : current.match;
  const lineups = current && current !== null ? current.lineups : null;
  const placed = current && current !== null ? current.placed : null;

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        {match === undefined ? (
          <Text style={styles.meta}>Loading match…</Text>
        ) : match === null ? (
          <Text style={styles.title}>Match not found.</Text>
        ) : (
          <View style={styles.block}>
            <Text style={styles.title}>
              {match.homeClubName} vs {match.awayClubName}
            </Text>
            <Text style={styles.meta}>{formatMatchDate(match.kickoffUtc)}</Text>
            <Text style={styles.meta}>{formatSeasonLabel(match.seasonYear)}</Text>
            {score ? <Text style={styles.score}>{score}</Text> : null}
            {lineups && placed ? (
              <>
                <LineupReadout team={lineups.away} slots={placed.away} />
                <LineupReadout team={lineups.home} slots={placed.home} />
              </>
            ) : (
              <Text style={styles.meta}>Lineups unavailable.</Text>
            )}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
        >
          <Text style={styles.backLabel}>Back to matches</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    gap: 24,
  },
  block: {
    gap: 8,
  },
  title: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  meta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: colors.muted,
  },
  score: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 28,
    color: colors.accent,
  },
  back: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  backPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
```

- [ ] **Step 3: Typecheck and lint**

```bash
npm run content:lineup-smoke
npm run typecheck
npx expo lint
npx tsc --noEmit
```

Expected: all PASS.

- [ ] **Step 4: Start or reload the iOS Simulator**

```bash
npx expo start --ios
```

Stop after the simulator is running. Do not tap or type in the UI.

- [ ] **Step 5: Hand the user this M3.1 click-test list**

- Open a match from the list and from Random.
- Header still shows teams, date, season, and score when present.
- Readout lists two formations and 22 starters with raw grid and placed row/col.
- Chelsea vs Manchester City shows `4-2-3-1` and `3-2-4-1`.
- Back returns to the picker.
- A bad match id still shows Match not found.

- [ ] **Step 6: Commit**

```bash
git add src/components/LineupReadout.tsx src/app/lineup/[matchId].tsx
git commit -m "$(cat <<'EOF'
Show a temporary lineup placement readout on the match screen.

EOF
)"
```

---

## M3.2 — Pitch + debug reveal

### Task 6: Branch

- [ ] **Step 1: Create the M3.2 branch from updated main**

```bash
git checkout main
git pull
git checkout -b feat/m3.2-pitch-reveal
```

---

### Task 7: Pitch markers and pitch view

**Files:**
- Create: `src/components/PitchSlot.tsx`
- Create: `src/components/PitchView.tsx`

**Interfaces:**
- Consumes: `PlacedSlot[]` for home and away, `revealed: boolean`
- Produces: `<PitchView home={} away={} revealed={} />`

- [ ] **Step 1: Add the slot marker**

Create `src/components/PitchSlot.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  slot: PlacedSlot;
  revealed: boolean;
};

export function PitchSlot({ slot, revealed }: Props) {
  return (
    <View
      style={[
        styles.wrap,
        {
          left: `${slot.x * 100}%`,
          top: `${slot.y * 100}%`,
        },
      ]}
    >
      <View style={styles.marker} />
      {revealed ? (
        <Text numberOfLines={2} style={styles.name}>
          {slot.displayName}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: 72,
    marginLeft: -36,
    marginTop: -10,
    alignItems: 'center',
  },
  marker: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.ink,
  },
  name: {
    marginTop: 2,
    fontFamily: 'DMSans_500Medium',
    fontSize: 9,
    lineHeight: 11,
    color: colors.cream,
    textAlign: 'center',
  },
});
```

- [ ] **Step 2: Add the pitch**

Create `src/components/PitchView.tsx`:

```tsx
import { StyleSheet, View } from 'react-native';

import { PitchSlot } from '@/components/PitchSlot';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  home: PlacedSlot[];
  away: PlacedSlot[];
  revealed: boolean;
};

export function PitchView({ home, away, revealed }: Props) {
  return (
    <View style={styles.pitch}>
      <View style={styles.halfway} />
      <View style={styles.centerCircle} />
      {[...away, ...home].map((slot) => (
        <PitchSlot
          key={`${slot.playerId}-${slot.sortOrder}`}
          slot={slot}
          revealed={revealed}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    aspectRatio: 0.68,
    backgroundColor: colors.pitchMid,
    borderWidth: 2,
    borderColor: colors.cream,
    overflow: 'hidden',
  },
  halfway: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 2,
    backgroundColor: colors.cream,
  },
  centerCircle: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: colors.cream,
    top: '50%',
    left: '50%',
    marginTop: -36,
    marginLeft: -36,
  },
});
```

- [ ] **Step 3: Commit**

```bash
git add src/components/PitchSlot.tsx src/components/PitchView.tsx
git commit -m "$(cat <<'EOF'
Add pitch and slot marker components for both lineups.

EOF
)"
```

---

### Task 8: Replace the readout with the pitch and reveal control

**Files:**
- Modify: `src/app/lineup/[matchId].tsx`
- Delete: `src/components/LineupReadout.tsx`

**Interfaces:**
- Consumes: `PitchView`, existing match load + `placeMatchLineups`
- Produces: M3.2 match screen with reveal toggle

- [ ] **Step 1: Update the match screen**

Keep the M3.1 load logic. Replace the readout block with:

- Away club name and formation
- `<PitchView home={placed.home} away={placed.away} revealed={revealed} />`
- Home club name and formation
- A pressable whose label is `Reveal names` when hidden and `Hide names` when shown

Full screen:

```tsx
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PitchView } from '@/components/PitchView';
import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { getMatch, getMatchLineups } from '@/content/repository';
import type { MatchLineups, MatchSummary } from '@/content/types';
import { placeMatchLineups } from '@/lineup/place';
import type { PlacedMatch } from '@/lineup/types';
import { colors } from '@/theme/colors';

type LoadedMatch = {
  id: number;
  match: MatchSummary | null;
  lineups: MatchLineups | null;
  placed: PlacedMatch | null;
};

export default function MatchScreen() {
  const db = useSQLiteContext();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const validId = Number.isInteger(parsedId) ? parsedId : null;
  const [loaded, setLoaded] = useState<LoadedMatch | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [validId]);

  useEffect(() => {
    if (validId === null) {
      return;
    }

    let cancelled = false;
    void Promise.all([getMatch(db, validId), getMatchLineups(db, validId)])
      .then(([match, lineups]) => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match,
            lineups,
            placed: lineups ? placeMatchLineups(lineups) : null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match: null,
            lineups: null,
            placed: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, validId]);

  const current = validId === null ? null : loaded?.id === validId ? loaded : undefined;
  const match = current === undefined ? undefined : current === null ? null : current.match;
  const lineups = current && current !== null ? current.lineups : null;
  const placed = current && current !== null ? current.placed : null;

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      {match === undefined ? (
        <Text style={styles.meta}>Loading match…</Text>
      ) : match === null ? (
        <Text style={styles.title}>Match not found.</Text>
      ) : (
        <View style={styles.block}>
          <Text style={styles.title}>
            {match.homeClubName} vs {match.awayClubName}
          </Text>
          <Text style={styles.meta}>
            {formatMatchDate(match.kickoffUtc)} · {formatSeasonLabel(match.seasonYear)}
            {score ? ` · ${score}` : ''}
          </Text>
          {lineups && placed ? (
            <>
              <Text style={styles.sideLabel}>
                {lineups.away.clubName} · {lineups.away.formation ?? 'unknown formation'}
              </Text>
              <PitchView home={placed.home} away={placed.away} revealed={revealed} />
              <Text style={styles.sideLabel}>
                {lineups.home.clubName} · {lineups.home.formation ?? 'unknown formation'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRevealed((value) => !value)}
                style={({ pressed }) => [styles.reveal, pressed && styles.backPressed]}
              >
                <Text style={styles.backLabel}>
                  {revealed ? 'Hide names' : 'Reveal names'}
                </Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.meta}>Lineups unavailable.</Text>
          )}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
      >
        <Text style={styles.backLabel}>Back to matches</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  block: {
    flex: 1,
    gap: 8,
  },
  title: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 32,
    color: colors.cream,
  },
  meta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: colors.muted,
  },
  sideLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: colors.cream,
    textAlign: 'center',
  },
  reveal: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 12,
    alignItems: 'center',
  },
  back: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  backPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
```

Delete `src/components/LineupReadout.tsx`.

- [ ] **Step 2: Typecheck and lint**

```bash
npm run content:lineup-smoke
npm run typecheck
npx expo lint
npx tsc --noEmit
```

Expected: all PASS.

- [ ] **Step 3: Start or reload the iOS Simulator**

```bash
npx expo start --ios
```

Stop after the simulator is running. Do not tap or type in the UI.

- [ ] **Step 4: Hand the user this M3.2 click-test list**

- Open several matches:
  - Manchester United vs Liverpool (`4-2-3-1` / `4-2-3-1`)
  - Tottenham vs Arsenal (`4-3-3` / `4-3-3`)
  - Chelsea vs Manchester City (`4-2-3-1` / `3-2-4-1`)
  - Manchester City vs Arsenal (`4-3-3` / `4-4-2`)
- Both shapes sit on one vertical pitch: home keeper at the bottom, away keeper at the top.
- Markers start blank. No shirt numbers.
- **Reveal names** shows all 22 display names. **Hide names** blanks them again.
- Away name + formation sit above the pitch; home name + formation sit below it.
- Markers stay on the pitch and revealed names stay readable.
- Back returns to the picker.

- [ ] **Step 5: Commit**

```bash
git add src/app/lineup/[matchId].tsx src/components/PitchView.tsx src/components/PitchSlot.tsx
git add -u src/components/LineupReadout.tsx
git commit -m "$(cat <<'EOF'
Replace the match stub with a two-sided pitch and a name reveal control.

EOF
)"
```

---

## Wrap-up for each ticket

After the user finishes click testing and any fixes:

1. Run a Bugbot review; report findings in chat only.
2. Stop. The user decides what to fix.
3. After fixes, or a decision to ship as-is: tick that ticket’s `CHECKLIST.md` checkboxes, then commit, push, and open the PR.
4. Wait until CI is green. Do not merge until the user confirms.
