# M2 Match Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Open the bundled content DB in the app, then let a player search imported matches, pick Random from the current filter, and land on a match stub.

**Architecture:** `src/content/` owns shared SQL, formatting, Random, and captions. Node smokes run that SQL with `better-sqlite3`. The app opens `assets/content.sqlite` through `expo-sqlite` `SQLiteProvider` and runs the same SQL with `getAllAsync` / `getFirstAsync`. Screens in `src/app/` only call the content module.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript strict, `expo-sqlite` ~58.0.19, existing `better-sqlite3` for Node smokes.

**Spec:** `docs/superpowers/specs/2026-12-20-m2-match-picker-design.md`

## Global Constraints

- Start from `main`. Never commit M2 work to `main`.
- Two tickets / two PRs: **M2.1** on `feat/m2.1-content-read-path`, then **M2.2** on `feat/m2.2-match-picker`.
- Install Expo packages with `npx expo install <package>`, never plain `npm install`.
- App is offline-first. Do not call API-Football from the app.
- Screens live in `src/app/`. DB access, Random, captions, and formatters live outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Do not create or edit `ios/` or `android/`.
- Skip Timed/Unlimited, pitch UI, guessing, scoring, and date search.
- Search is team name + season.
- Random picks from the current filtered list; if that list is empty, pick from all imported matches.
- Random caption copy is exact:
  - No team/season filter: `Random from all N imported matches`
  - Filter with matches: `Random from the N matches shown`
  - Filter with no matches: `No matches found. Random will pick from all N imported matches`
- Season year `2024` displays as `2024/25`.
- Stub dates use the UTC calendar date from `kickoffUtc`.
- Before each ticket is done: `npx expo lint` and `npx tsc --noEmit`. Also run `npm run typecheck`.
- Do not tick `PLAN.md` M2 checkboxes until the matching PR merges.
- Commit only when the user has asked to execute this plan.

## File map

| Path | Responsibility |
|---|---|
| `metro.config.js` | Treat `.sqlite` as a Metro asset |
| `src/types/assets.d.ts` | Allow `require('...sqlite')` |
| `src/content/types.ts` | `Season`, `MatchSummary`, `MatchListFilters` |
| `src/content/queries.ts` | Shared SQL + row mapping. No DB driver imports |
| `src/content/format.ts` | Season label + UTC date |
| `scripts/content/node-repository.ts` | `better-sqlite3` readers for Node smokes. Kept out of `src/` so the app never bundles `better-sqlite3` |
| `src/content/repository.ts` | `expo-sqlite` readers for the app |
| `src/content/random.ts` | Filtered Random with all-imported fallback |
| `src/content/random-caption.ts` | Live Random caption text |
| `src/content/database.ts` | Bundled asset id, DB name, `forceOverwrite` |
| `scripts/content/query-smoke.ts` | M2.1 Node tests against shipped DB |
| `scripts/content/random-smoke.ts` | M2.2 Random + caption tests |
| `src/app/_layout.tsx` | `SQLiteProvider` around the stack |
| `src/app/index.tsx` | Home CTA; M2.1 count readout, M2.2 navigation |
| `src/app/lineup/index.tsx` | Match picker |
| `src/app/lineup/[matchId].tsx` | Match stub |
| `src/components/MatchRow.tsx` | One picker row |
| `package.json` / `.github/workflows/ci.yml` | Smoke scripts + CI |

`queries.ts` must not import `expo-sqlite` or `better-sqlite3`.

---

## M2.1 — Content read path

### Task 1: Branch, expo-sqlite, Metro asset

**Files:**
- Create: `metro.config.js`
- Create: `src/types/assets.d.ts`
- Modify: `package.json`
- Modify: `app.json` only if `npx expo install expo-sqlite` adds a plugin

**Interfaces:**
- Consumes: existing Expo SDK 58 app
- Produces: `expo-sqlite` installed; `.sqlite` files bundle as assets

- [ ] **Step 1: Create the M2.1 branch from main**

```bash
git checkout main
git pull
git checkout -b feat/m2.1-content-read-path
```

Expected: on `feat/m2.1-content-read-path`.

- [ ] **Step 2: Install expo-sqlite**

```bash
npx expo install expo-sqlite
```

Expected: `package.json` lists `expo-sqlite`. SDK 58 docs recommend `~58.0.19`. Do not add SQLCipher or FTS plugin config.

- [ ] **Step 3: Add Metro config so `.sqlite` is an asset**

Metro default `assetExts` does not include `sqlite` or `db`. Create `metro.config.js`:

```js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('sqlite')) {
  config.resolver.assetExts.push('sqlite');
}

module.exports = config;
```

- [ ] **Step 4: Allow TypeScript to require `.sqlite` files**

Create `src/types/assets.d.ts`:

```ts
declare module '*.sqlite' {
  const assetId: number;
  export default assetId;
}
```

- [ ] **Step 5: Typecheck**

```bash
npx tsc --noEmit
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json metro.config.js src/types/assets.d.ts app.json
git commit -m "$(cat <<'EOF'
Add expo-sqlite and bundle .sqlite content assets.

EOF
)"
```

---

### Task 2: Shared match queries and Node smoke

**Files:**
- Create: `src/content/types.ts`
- Create: `src/content/queries.ts`
- Create: `scripts/content/node-repository.ts`
- Create: `scripts/content/query-smoke.ts`
- Modify: `package.json`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: shipped `assets/content.sqlite`
- Produces:
  - `MatchSummary`, `Season`, `MatchListFilters`
  - `COUNT_MATCHES_SQL`, `LIST_SEASONS_SQL`, `GET_MATCH_SQL`
  - `listMatchesQuery(filters: MatchListFilters): { sql: string; params: Array<string | number> }`
  - `mapMatch(row: MatchRow): MatchSummary`
  - Node: `countMatches(db)`, `listSeasons(db)`, `listMatches(db, filters?)`, `getMatch(db, id)`

- [ ] **Step 1: Write the failing Node smoke**

Create `scripts/content/query-smoke.ts`:

```ts
/**
 * App content-query smoke against the shipped slice.
 * Usage: npm run content:query-smoke
 */
import { CONTENT_DB_PATH } from './paths';
import { openContentDb } from './db';
import {
  countMatches,
  getMatch,
  listMatches,
  listSeasons,
} from './node-repository';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const db = openContentDb(CONTENT_DB_PATH);

try {
  assert(countMatches(db) === 15, 'countMatches is 15');

  const all = listMatches(db);
  assert(all.length === 15, 'listMatches with no filters returns 15');

  const arsenal = listMatches(db, { teamQuery: 'Arsenal' });
  assert(arsenal.length === 4, 'Arsenal plays 4 imported matches');
  assert(
    arsenal.every(
      (match) =>
        match.homeClubName === 'Arsenal' || match.awayClubName === 'Arsenal',
    ),
    'Arsenal query returns only Arsenal matches',
  );

  const season = listMatches(db, { seasonYear: 2024 });
  assert(season.length === 15, 'season 2024 returns the current slice');

  const seasons = listSeasons(db);
  assert(seasons.length === 1, 'one imported season');
  assert(seasons[0]?.year === 2024, 'imported season year is 2024');

  const first = getMatch(db, 1);
  assert(first !== null, 'match 1 exists');
  assert(first?.homeClubName === 'Chelsea', 'match 1 home is Chelsea');
  assert(first?.awayClubName === 'Manchester City', 'match 1 away is Manchester City');

  assert(getMatch(db, 9999) === null, 'missing match returns null');

  console.log('content query smoke passed');
} finally {
  db.close();
}
```

Add to `package.json` scripts:

```json
"content:query-smoke": "tsx scripts/content/query-smoke.ts"
```

- [ ] **Step 2: Run the smoke to verify it fails**

```bash
npm run content:query-smoke
```

Expected: FAIL because `scripts/content/node-repository` does not exist.

- [ ] **Step 3: Add types**

Create `src/content/types.ts`:

```ts
export type Season = {
  year: number;
};

export type MatchSummary = {
  id: number;
  kickoffUtc: string | null;
  seasonYear: number;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};

export type MatchListFilters = {
  teamQuery?: string;
  seasonYear?: number;
};

export type MatchRow = {
  id: number;
  kickoffUtc: string | null;
  seasonYear: number;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};
```

- [ ] **Step 4: Add shared SQL and mapping**

Create `src/content/queries.ts`:

```ts
import type { MatchListFilters, MatchRow, MatchSummary, Season } from './types';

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

export function listMatchesQuery(filters: MatchListFilters = {}): {
  sql: string;
  params: Array<string | number>;
} {
  const clauses: string[] = [];
  const params: Array<string | number> = [];
  const teamQuery = filters.teamQuery?.trim() ?? '';

  if (filters.seasonYear !== undefined) {
    clauses.push('s.year = ?');
    params.push(filters.seasonYear);
  }

  if (teamQuery.length > 0) {
    clauses.push('(lower(home.name) LIKE ? OR lower(away.name) LIKE ?)');
    const like = `%${teamQuery.toLowerCase()}%`;
    params.push(like, like);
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
```

- [ ] **Step 5: Add the Node repository**

Create `scripts/content/node-repository.ts`:

```ts
import type Database from 'better-sqlite3';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_SQL,
  LIST_SEASONS_SQL,
  listMatchesQuery,
  mapMatch,
  mapSeason,
} from '../../src/content/queries';
import type {
  MatchListFilters,
  MatchRow,
  MatchSummary,
  Season,
} from '../../src/content/types';

export function countMatches(db: Database.Database): number {
  const row = db.prepare(COUNT_MATCHES_SQL).get() as { count: number };
  return row.count;
}

export function listSeasons(db: Database.Database): Season[] {
  return (db.prepare(LIST_SEASONS_SQL).all() as Array<{ year: number }>).map(mapSeason);
}

export function listMatches(
  db: Database.Database,
  filters: MatchListFilters = {},
): MatchSummary[] {
  const { sql, params } = listMatchesQuery(filters);
  return (db.prepare(sql).all(...params) as MatchRow[]).map(mapMatch);
}

export function getMatch(db: Database.Database, id: number): MatchSummary | null {
  const row = db.prepare(GET_MATCH_SQL).get(id) as MatchRow | undefined;
  return row ? mapMatch(row) : null;
}
```

- [ ] **Step 6: Run the smoke to verify it passes**

```bash
npm run content:query-smoke
```

Expected: `content query smoke passed`

- [ ] **Step 7: Add the smoke to CI**

In `.github/workflows/ci.yml`, after the Typecheck step, add:

```yaml
      - name: Content query smoke
        run: npm run content:query-smoke
```

- [ ] **Step 8: Typecheck**

```bash
npx tsc --noEmit
```

Expected: PASS. `tsconfig.json` excludes `scripts/`, so the smoke file is not part of app typecheck. `src/content/*` is included.

- [ ] **Step 9: Commit**

```bash
git add src/content/types.ts src/content/queries.ts scripts/content/node-repository.ts scripts/content/query-smoke.ts package.json .github/workflows/ci.yml
git commit -m "$(cat <<'EOF'
Add shared content match queries and a Node smoke against the shipped slice.

EOF
)"
```

---

### Task 3: Open the bundled DB in the app

**Files:**
- Create: `src/content/database.ts`
- Create: `src/content/repository.ts`
- Modify: `src/app/_layout.tsx`
- Modify: `src/app/index.tsx`

**Interfaces:**
- Consumes: `countMatches` SQL from Task 2; `SQLiteProvider`, `useSQLiteContext` from `expo-sqlite`
- Produces:
  - `CONTENT_DATABASE_NAME = 'content.sqlite'`
  - `contentDatabaseAssetId`
  - App: `countMatches(db: SQLiteDatabase): Promise<number>`
  - App: `listSeasons`, `listMatches`, `getMatch` with the same names as the Node repository, returning Promises

- [ ] **Step 1: Add bundled DB constants**

Create `src/content/database.ts`:

```ts
export const CONTENT_DATABASE_NAME = 'content.sqlite';

export const contentDatabaseAssetId = require('../../assets/content.sqlite') as number;
```

Use `forceOverwrite: true` when opening. The snapshot is read-only content; a new shipped DB must replace the copied file.

- [ ] **Step 2: Add the app repository**

Create `src/content/repository.ts`:

```ts
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  COUNT_MATCHES_SQL,
  GET_MATCH_SQL,
  LIST_SEASONS_SQL,
  listMatchesQuery,
  mapMatch,
  mapSeason,
} from './queries';
import type { MatchListFilters, MatchRow, MatchSummary, Season } from './types';

export async function countMatches(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(COUNT_MATCHES_SQL);
  return row?.count ?? 0;
}

export async function listSeasons(db: SQLiteDatabase): Promise<Season[]> {
  const rows = await db.getAllAsync<{ year: number }>(LIST_SEASONS_SQL);
  return rows.map(mapSeason);
}

export async function listMatches(
  db: SQLiteDatabase,
  filters: MatchListFilters = {},
): Promise<MatchSummary[]> {
  const { sql, params } = listMatchesQuery(filters);
  const rows = await db.getAllAsync<MatchRow>(sql, params);
  return rows.map(mapMatch);
}

export async function getMatch(
  db: SQLiteDatabase,
  id: number,
): Promise<MatchSummary | null> {
  const row = await db.getFirstAsync<MatchRow>(GET_MATCH_SQL, [id]);
  return row ? mapMatch(row) : null;
}
```

- [ ] **Step 3: Wrap the root layout in SQLiteProvider**

Replace `src/app/_layout.tsx` with:

```tsx
import {
  BebasNeue_400Regular,
  useFonts as useBebasFonts,
} from '@expo-google-fonts/bebas-neue';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
  useFonts as useDmSansFonts,
} from '@expo-google-fonts/dm-sans';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  CONTENT_DATABASE_NAME,
  contentDatabaseAssetId,
} from '@/content/database';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  const [bebasLoaded] = useBebasFonts({ BebasNeue_400Regular });
  const [dmSansLoaded] = useDmSansFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.pitchDeep);
  }, []);

  if (!bebasLoaded || !dmSansLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.pitchDeep,
        }}
      >
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (dbError) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.pitchDeep,
          paddingHorizontal: 28,
        }}
      >
        <Text style={{ color: colors.cream, fontFamily: 'DMSans_400Regular' }}>
          Could not open quiz content.
        </Text>
      </View>
    );
  }

  return (
    <SQLiteProvider
      databaseName={CONTENT_DATABASE_NAME}
      assetSource={{ assetId: contentDatabaseAssetId, forceOverwrite: true }}
      onError={(error) => {
        setDbError(error.message);
      }}
    >
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pitchDeep },
        }}
      />
    </SQLiteProvider>
  );
}
```

Docs: `SQLiteProvider` + `assetSource` is the SDK 58 path for an existing bundled DB. See `https://docs.expo.dev/versions/v58.0.0/sdk/sqlite.md`.

- [ ] **Step 4: Show the M2.1 Home readout**

In `src/app/index.tsx`, keep the current shell and add the count. Full file:

```tsx
import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { countMatches } from '@/content/repository';
import { colors } from '@/theme/colors';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [countError, setCountError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void countMatches(db)
      .then((count) => {
        if (!cancelled) {
          setMatchCount(count);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCountError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db]);

  const readout = countError
    ? 'Could not read quiz content.'
    : matchCount === null
      ? 'Loading matches…'
      : `${matchCount} matches loaded`;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.backdrop} />
      <View style={styles.content}>
        <Text style={styles.brand}>The Great Football Quiz</Text>
        <Text style={styles.tagline}>
          Name the lineups. Know the game. Offline and ready when you are.
        </Text>

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => {
            // Guess the Lineup picker arrives in M2.2
          }}
        >
          <Text style={styles.ctaLabel}>Guess the Lineup</Text>
          <Text style={styles.ctaHint}>Coming in the next milestones</Text>
        </Pressable>

        <Text style={styles.readout}>{readout}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.pitchMid,
    opacity: 0.35,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 20,
  },
  brand: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 56,
    lineHeight: 58,
    color: colors.cream,
    letterSpacing: 1,
  },
  tagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 17,
    lineHeight: 26,
    color: colors.muted,
    maxWidth: 320,
  },
  cta: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  ctaPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  ctaLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 18,
    color: colors.cream,
  },
  ctaHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  readout: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: colors.muted,
  },
});
```

- [ ] **Step 5: Verify on simulator**

```bash
npx expo start
```

Open Android emulator or iOS Simulator. Expected: Home shows `15 matches loaded`. If Metro cannot resolve `.sqlite`, re-check Task 1 and restart with a cleared cache: `npx expo start --clear`.

- [ ] **Step 6: Lint and typecheck**

```bash
npx expo lint
npx tsc --noEmit
npm run content:query-smoke
```

Expected: all PASS. If `npx expo lint` offers to install ESLint, accept the Expo default config and re-run.

- [ ] **Step 7: Commit**

```bash
git add src/content/database.ts src/content/repository.ts src/app/_layout.tsx src/app/index.tsx
git commit -m "$(cat <<'EOF'
Open the bundled content DB in the app and show the match count.

EOF
)"
```

M2.1 is ready for a PR into `main`. Do not start M2.2 on the M2.1 branch.

---

## M2.2 — Match picker

Start only after M2.1 is merged, or from the M2.1 branch if that PR is still open and the user wants to stack. Prefer `main` after M2.1 merges.

### Task 4: Branch, Random, captions, formatters

**Files:**
- Create: `src/content/format.ts`
- Create: `src/content/random.ts`
- Create: `src/content/random-caption.ts`
- Create: `scripts/content/random-smoke.ts`
- Modify: `package.json`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `MatchSummary` from Task 2
- Produces:
  - `formatSeasonLabel(year: number): string`
  - `formatMatchDate(kickoffUtc: string | null): string`
  - `hasActiveFilter(filters: MatchListFilters): boolean`
  - `pickRandomMatch(filtered: MatchSummary[], allImported: MatchSummary[], random?: () => number): MatchSummary | null`
  - `randomPoolCaption(args: { hasFilter: boolean; filteredCount: number; importedCount: number }): string`

- [ ] **Step 1: Create the M2.2 branch**

```bash
git checkout main
git pull
git checkout -b feat/m2.2-match-picker
```

- [ ] **Step 2: Write the failing Random smoke**

Create `scripts/content/random-smoke.ts`:

```ts
/**
 * Random picker + caption smoke.
 * Usage: npm run content:random-smoke
 */
import { formatMatchDate, formatSeasonLabel } from '../../src/content/format';
import { pickRandomMatch } from '../../src/content/random';
import { randomPoolCaption } from '../../src/content/random-caption';
import type { MatchSummary } from '../../src/content/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function match(id: number, home: string, away: string): MatchSummary {
  return {
    id,
    kickoffUtc: '2024-08-18T15:30:00+00:00',
    seasonYear: 2024,
    homeClubName: home,
    awayClubName: away,
    homeGoals: 0,
    awayGoals: 1,
  };
}

const arsenal = [match(3, 'Tottenham', 'Arsenal'), match(4, 'Manchester City', 'Arsenal')];
const all = [...arsenal, match(1, 'Chelsea', 'Manchester City')];

assert(formatSeasonLabel(2024) === '2024/25', 'season label');
assert(formatMatchDate('2024-08-18T15:30:00+00:00') === '2024-08-18', 'utc date');
assert(formatMatchDate(null) === 'Date TBC', 'missing date');

const fromFilter = pickRandomMatch(arsenal, all, () => 0);
assert(fromFilter?.id === 3, 'Random uses the filtered list when it has matches');

const fallback = pickRandomMatch([], all, () => 0);
assert(fallback?.id === 3, 'Random falls back to all imported matches');

assert(pickRandomMatch([], [], () => 0) === null, 'Random returns null when nothing is imported');

assert(
  randomPoolCaption({ hasFilter: false, filteredCount: 15, importedCount: 15 }) ===
    'Random from all 15 imported matches',
  'unfiltered caption',
);
assert(
  randomPoolCaption({ hasFilter: true, filteredCount: 4, importedCount: 15 }) ===
    'Random from the 4 matches shown',
  'filtered caption',
);
assert(
  randomPoolCaption({ hasFilter: true, filteredCount: 0, importedCount: 15 }) ===
    'No matches found. Random will pick from all 15 imported matches',
  'empty filter caption',
);

console.log('random smoke passed');
```

Add:

```json
"content:random-smoke": "tsx scripts/content/random-smoke.ts"
```

- [ ] **Step 3: Run the smoke to verify it fails**

```bash
npm run content:random-smoke
```

Expected: FAIL because the new modules do not exist.

- [ ] **Step 4: Implement formatters, Random, and captions**

Create `src/content/format.ts`:

```ts
export function formatSeasonLabel(year: number): string {
  const next = String(year + 1).slice(-2);
  return `${year}/${next}`;
}

export function formatMatchDate(kickoffUtc: string | null): string {
  if (!kickoffUtc) {
    return 'Date TBC';
  }

  return kickoffUtc.slice(0, 10);
}
```

Create `src/content/random.ts`:

```ts
import type { MatchListFilters, MatchSummary } from './types';

export function hasActiveFilter(filters: MatchListFilters): boolean {
  return Boolean(filters.teamQuery?.trim()) || filters.seasonYear !== undefined;
}

export function pickRandomMatch(
  filtered: MatchSummary[],
  allImported: MatchSummary[],
  random: () => number = Math.random,
): MatchSummary | null {
  const pool = filtered.length > 0 ? filtered : allImported;
  if (pool.length === 0) {
    return null;
  }

  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index] ?? null;
}
```

Create `src/content/random-caption.ts`:

```ts
export function randomPoolCaption(args: {
  hasFilter: boolean;
  filteredCount: number;
  importedCount: number;
}): string {
  if (!args.hasFilter) {
    return `Random from all ${args.importedCount} imported matches`;
  }

  if (args.filteredCount === 0) {
    return `No matches found. Random will pick from all ${args.importedCount} imported matches`;
  }

  return `Random from the ${args.filteredCount} matches shown`;
}
```

- [ ] **Step 5: Run the smoke to verify it passes**

```bash
npm run content:random-smoke
```

Expected: `random smoke passed`

- [ ] **Step 6: Add the smoke to CI**

In `.github/workflows/ci.yml`, after Content query smoke:

```yaml
      - name: Random picker smoke
        run: npm run content:random-smoke
```

- [ ] **Step 7: Commit**

```bash
git add src/content/format.ts src/content/random.ts src/content/random-caption.ts scripts/content/random-smoke.ts package.json .github/workflows/ci.yml
git commit -m "$(cat <<'EOF'
Add Random match selection, pool captions, and date/season formatters.

EOF
)"
```

---

### Task 5: Match picker screen

**Files:**
- Create: `src/components/MatchRow.tsx`
- Create: `src/app/lineup/index.tsx`

**Interfaces:**
- Consumes: `listMatches`, `listSeasons`, `countMatches`, `hasActiveFilter`, `pickRandomMatch`, `randomPoolCaption`, `formatSeasonLabel`, `formatMatchDate`
- Produces: route `/lineup`

- [ ] **Step 1: Add the match row component**

Create `src/components/MatchRow.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMatchDate } from '@/content/format';
import type { MatchSummary } from '@/content/types';
import { colors } from '@/theme/colors';

type MatchRowProps = {
  match: MatchSummary;
  onPress: () => void;
};

export function MatchRow({ match, onPress }: MatchRowProps) {
  const score =
    match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.teams}>
        <Text style={styles.title}>
          {match.homeClubName} vs {match.awayClubName}
        </Text>
        <Text style={styles.meta}>{formatMatchDate(match.kickoffUtc)}</Text>
      </View>
      {score ? <Text style={styles.score}>{score}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  teams: {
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
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.accent,
  },
});
```

- [ ] **Step 2: Add the picker route**

Create `src/app/lineup/index.tsx`:

```tsx
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MatchRow } from '@/components/MatchRow';
import { formatSeasonLabel } from '@/content/format';
import { hasActiveFilter, pickRandomMatch } from '@/content/random';
import { randomPoolCaption } from '@/content/random-caption';
import { countMatches, listMatches, listSeasons } from '@/content/repository';
import type { MatchSummary, Season } from '@/content/types';
import { colors } from '@/theme/colors';

export default function LineupPickerScreen() {
  const db = useSQLiteContext();
  const [teamQuery, setTeamQuery] = useState('');
  const [seasonYear, setSeasonYear] = useState<number | undefined>(undefined);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      teamQuery,
      seasonYear,
    }),
    [teamQuery, seasonYear],
  );

  useEffect(() => {
    let cancelled = false;

    void Promise.all([listSeasons(db), countMatches(db)])
      .then(([nextSeasons, nextCount]) => {
        if (!cancelled) {
          setSeasons(nextSeasons);
          setImportedCount(nextCount);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not open quiz content.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db]);

  useEffect(() => {
    let cancelled = false;

    void listMatches(db, filters)
      .then((rows) => {
        if (!cancelled) {
          setMatches(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not open quiz content.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, filters]);

  const caption = randomPoolCaption({
    hasFilter: hasActiveFilter(filters),
    filteredCount: matches.length,
    importedCount,
  });

  async function openRandom() {
    const filtered = await listMatches(db, filters);
    const allImported = await listMatches(db);
    const picked = pickRandomMatch(filtered, allImported);
    if (!picked) {
      return;
    }

    router.push({
      pathname: '/lineup/[matchId]',
      params: { matchId: String(picked.id) },
    });
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.error}>{error}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.heading}>Pick a match</Text>

      <TextInput
        value={teamQuery}
        onChangeText={setTeamQuery}
        placeholder="Search team"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />

      <View style={styles.seasons}>
        <Pressable
          onPress={() => setSeasonYear(undefined)}
          style={[styles.chip, seasonYear === undefined && styles.chipActive]}
        >
          <Text style={styles.chipLabel}>All</Text>
        </Pressable>
        {seasons.map((season) => (
          <Pressable
            key={season.year}
            onPress={() => setSeasonYear(season.year)}
            style={[styles.chip, seasonYear === season.year && styles.chipActive]}
          >
            <Text style={styles.chipLabel}>{formatSeasonLabel(season.year)}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void openRandom();
        }}
        style={({ pressed }) => [styles.random, pressed && styles.randomPressed]}
      >
        <Text style={styles.randomLabel}>Random</Text>
      </Pressable>
      <Text style={styles.caption}>{caption}</Text>

      <FlatList
        data={matches}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No matches found.</Text>}
        renderItem={({ item }) => (
          <MatchRow
            match={item}
            onPress={() =>
              router.push({
                pathname: '/lineup/[matchId]',
                params: { matchId: String(item.id) },
              })
            }
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  heading: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.24)',
    color: colors.cream,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  seasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    borderColor: colors.accent,
  },
  chipLabel: {
    fontFamily: 'DMSans_500Medium',
    color: colors.cream,
  },
  random: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  randomPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  randomLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
  caption: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  list: {
    gap: 10,
    paddingBottom: 24,
  },
  empty: {
    fontFamily: 'DMSans_400Regular',
    color: colors.muted,
    paddingVertical: 12,
  },
  error: {
    fontFamily: 'DMSans_400Regular',
    color: colors.cream,
    padding: 20,
  },
});
```

If typed routes have not regenerated `/lineup/[matchId]` yet, start Expo once so `.expo/types` updates, then typecheck.

- [ ] **Step 3: Commit**

```bash
git add src/components/MatchRow.tsx src/app/lineup/index.tsx
git commit -m "$(cat <<'EOF'
Add the Guess the Lineup match picker with search, season filter, and Random.

EOF
)"
```

---

### Task 6: Match stub and Home navigation

**Files:**
- Create: `src/app/lineup/[matchId].tsx`
- Modify: `src/app/index.tsx`

**Interfaces:**
- Consumes: `getMatch(db, id)`, `formatSeasonLabel`, `formatMatchDate`
- Produces: route `/lineup/[matchId]`; Home **Guess the Lineup** navigates to `/lineup`

- [ ] **Step 1: Add the stub screen**

Create `src/app/lineup/[matchId].tsx`:

```tsx
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { getMatch } from '@/content/repository';
import type { MatchSummary } from '@/content/types';
import { colors } from '@/theme/colors';

export default function MatchStubScreen() {
  const db = useSQLiteContext();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const [match, setMatch] = useState<MatchSummary | null | undefined>(undefined);

  useEffect(() => {
    const id = Number(matchId);
    if (!Number.isInteger(id)) {
      setMatch(null);
      return;
    }

    let cancelled = false;
    void getMatch(db, id)
      .then((row) => {
        if (!cancelled) {
          setMatch(row);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMatch(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, matchId]);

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
          <Text style={styles.meta}>{formatMatchDate(match.kickoffUtc)}</Text>
          <Text style={styles.meta}>{formatSeasonLabel(match.seasonYear)}</Text>
          {score ? <Text style={styles.score}>{score}</Text> : null}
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
    paddingHorizontal: 24,
    paddingTop: 24,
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

- [ ] **Step 2: Point Home at the picker and remove the M2.1 readout**

Replace `src/app/index.tsx` with:

```tsx
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.backdrop} />
      <View style={styles.content}>
        <Text style={styles.brand}>The Great Football Quiz</Text>
        <Text style={styles.tagline}>
          Name the lineups. Know the game. Offline and ready when you are.
        </Text>

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => {
            router.push('/lineup');
          }}
        >
          <Text style={styles.ctaLabel}>Guess the Lineup</Text>
          <Text style={styles.ctaHint}>Pick a match and name the lineups</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.pitchMid,
    opacity: 0.35,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 20,
  },
  brand: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 56,
    lineHeight: 58,
    color: colors.cream,
    letterSpacing: 1,
  },
  tagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 17,
    lineHeight: 26,
    color: colors.muted,
    maxWidth: 320,
  },
  cta: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  ctaPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  ctaLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 18,
    color: colors.cream,
  },
  ctaHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
});
```

- [ ] **Step 3: Record the M2 ticket split in PLAN.md**

Under `### M2 — Match picker`, keep the existing checkboxes and add:

```markdown
Broken into reviewable tickets (each = branch + PR):

#### M2.1 — Content read path
- [ ] Open bundled `assets/content.sqlite` in the app and query matches/seasons.
- [ ] **Test:** simulator shows 15 matches loaded; `npm run content:query-smoke` passes.

#### M2.2 — Match picker
- [ ] List/search matches (team name, season) and Random with pool caption.
- [ ] Match stub after a pick.
- [ ] **Test:** find a club’s games; Random returns imported fixtures only.
```

Do not tick the original M2 checkboxes in this PR.

- [ ] **Step 4: Simulator test for M2.2**

```bash
npx expo start
```

On simulator:

1. Home → Guess the Lineup shows 15 matches.
2. Caption reads `Random from all 15 imported matches`.
3. Search `Arsenal` → 4 rows, caption `Random from the 4 matches shown`.
4. Search `zzz` → `No matches found.` and caption `No matches found. Random will pick from all 15 imported matches`.
5. Random from that empty filter opens a stub from the imported 15.
6. Tap a row → stub shows teams, `YYYY-MM-DD`, `2024/25`, score.
7. Back returns to the picker.
8. Random with no filter opens a stub.

- [ ] **Step 5: Lint, typecheck, smokes**

```bash
npx expo lint
npx tsc --noEmit
npm run content:query-smoke
npm run content:random-smoke
```

Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/lineup/[matchId].tsx src/app/index.tsx PLAN.md
git commit -m "$(cat <<'EOF'
Add the match stub and send Guess the Lineup to the picker.

EOF
)"
```

M2.2 is ready for a PR into `main`. After merge, tick the M2 checkboxes in `PLAN.md`.

---

## Spec coverage

| Spec requirement | Task |
|---|---|
| M2.1 expo-sqlite + bundled DB | 1, 3 |
| Shared SQL, Node tests | 2 |
| Home “15 matches loaded” | 3 |
| Home → picker | 6 |
| Team + season search | 2, 5 |
| Random filtered + fallback | 4, 5 |
| Random caption | 4, 5 |
| Match stub | 6 |
| Empty / error states | 3, 5, 6 |
| Lint + typecheck | 3, 6 |
