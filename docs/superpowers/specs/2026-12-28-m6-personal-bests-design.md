# M6 Personal Bests Design

**Date:** 2026-12-28  
**Status:** Approved  
**Milestone:** M6 — Personal bests  
**Depends on:** M5.3 Give up and the finished pitch

## Goal

Save Timed runs on the device, show a run's place on the finished pitch when it makes the top 10, and list the Timed top 10 on a Personal bests screen.

## Locked decisions

| Topic | Decision |
|---|---|
| Tickets | One ticket for all of M6 |
| Storage | One separate SQLite file, `progress.sqlite`, with a `lineup_runs` table |
| Future games | Each game gets its own table and its own top 10 |
| Saved runs | Every Timed round with a score above 0, including Give up |
| Unlimited | Never saved, no place line, no board |
| Retention | Keep every saved run. The top 10 is a query |
| Progress | Store how many players were found. 22 means finished |
| Ranking | Highest score, then finished runs, then shorter duration, then earlier run |
| Repeat matches | Each run gets its own row |
| Place line | On the message line above the clock and score, only when in the top 10 |
| Place copy | `New personal best!` for #1, otherwise `#3 in your top 10` |
| Entry | **Personal bests** button on Home, below **Guess the Lineup** |
| Game switcher | Added when a second game arrives |
| Rows | Rank, teams, match date, time, score, players found, hints used, and `Gave up` on unfinished rounds. Rows are read-only |
| Killed app | The saved run stays. The next launch opens Home as usual |

## Storage

`progress.sqlite` is separate from `content.sqlite`, which the app replaces on every launch.

The app opens `progress.sqlite` with `openDatabaseAsync` the first time it is needed and reuses that connection. The existing content `SQLiteProvider` stays as it is. If opening fails, the next call tries again.

The schema version lives in `PRAGMA user_version`. Opening a new file creates version 1. Reopening an existing file leaves its runs alone.

```sql
CREATE TABLE IF NOT EXISTS lineup_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL,
  match_api_football_id INTEGER NOT NULL,
  home_club_name TEXT NOT NULL,
  away_club_name TEXT NOT NULL,
  kickoff_utc TEXT,
  score INTEGER NOT NULL CHECK (score > 0),
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  found_count INTEGER NOT NULL CHECK (found_count BETWEEN 0 AND 22),
  hints_used INTEGER NOT NULL CHECK (hints_used >= 0),
  finished_at INTEGER NOT NULL
);
```

- `match_api_football_id` is the stable API-Football ID, so runs survive a content database rebuild.
- Team names and `kickoff_utc` are copied at save time, so the board does not need the content database.
- `hints_used` is the number of hints taken during the round.
- `finished_at` is the time the round ended, in epoch milliseconds.
- `mode` is always `timed` for now. The top 10 query still filters on it.

## Ranking

A run is finished when `found_count` is 22. That number is one constant in code.

The top 10 is ordered by:

1. `score`, highest first
2. Finished runs before unfinished runs
3. `duration_ms`, shortest first
4. `finished_at`, earliest first
5. `id`, lowest first

After saving a run, the app reads the top 10 and finds the new run's position. The place is 1 to 10, or none.

## Match screen

- When a Timed match loads, the app opens `progress.sqlite` ahead of time, so the connection is ready if the round ends by backgrounding.
- Ending a round saves it once. 22/22, Give up, confirmed leave, backgrounding, and locking all go through the same end-round path.
- The saved score and duration match what the finished pitch shows.
- On 22/22, the save includes the player who was just found.
- The place line appears in the guess bar's message line, above the clock and score.
- If the player leaves before the save finishes, the run is still saved.
- If saving fails, the finished pitch shows as usual without a place line.

## Personal bests screen

- Home has a **Personal bests** button below **Guess the Lineup**, with the hint `Your top 10 runs`, which also fits future games.
- The screen title is **Personal bests**, with the subtitle `Guess the Lineup · Timed top 10`.
- Each row shows:
  - Rank on the left
  - `Home vs Away` as the title
  - Match date, time as `M:SS`, and `Gave up` for unfinished rounds on a second line
  - Players found and hints used on a third line, such as `18/22 players · 2 hints`
  - Score on the right
- Rows cannot be tapped.
- With no runs, the screen shows `No Timed runs yet. Play a Timed match to get on the board.`
- If loading fails, the screen shows `Could not load personal bests.`
- **Back** returns Home.
- The screen uses the current app styling. M7 redesigns it with the rest of the app.

## Code

| Unit | Does | Depends on |
|---|---|---|
| `src/progress/queries.ts` (new) | Schema, insert and top 10 SQL, row mapping | Nothing |
| `src/progress/database.ts` (new) | Opens and migrates `progress.sqlite` | `expo-sqlite`, queries |
| `src/progress/repository.ts` (new) | Saves a run and returns its place; lists the top 10 | database, queries |
| `src/lineup/personal-bests.ts` (new) | Whether a round is saved, builds the run, place line text | Scoring, game mode |
| `src/content/` | Adds the match's API-Football ID to `MatchSummary` | Existing content queries |
| `src/app/lineup/[matchId].tsx` | Saves the run on round end and shows its place | Repository, personal bests |
| `src/app/bests.tsx` (new) | Personal bests screen | Repository |
| `src/components/BestRunRow.tsx` (new) | One top 10 row | Formatting helpers |
| `src/app/index.tsx` | **Personal bests** button | Expo Router |

## Testing

`npm run content:bests-smoke` needs no database and runs in the CI unit test job. It covers:

- A Timed run above 0 is saved, whether finished or given up.
- A 0-point Timed run and any Unlimited run are not saved.
- The built run carries the score, duration, found count, hints, and match details.
- Place 1 is `New personal best!`, places 2 to 10 are `#N in your top 10`, and no place gives no text.

`npm run content:bests-db-smoke` uses an in-memory `better-sqlite3` database and runs in the CI integration test job. It covers:

- Creating the schema twice keeps existing runs.
- Saving and reading back a run.
- Score order and each tie-break.
- Only 10 runs are returned.
- A new run's place inside the top 10, and no place outside it.
- The same match can appear more than once.

`content:query-smoke` also checks that a match carries its API-Football ID.

Run `npm run lint` and `npm run typecheck` as well.

The user click-tests on the simulator:

- Personal bests shows the empty message before any run.
- A few Timed rounds show the right place line and appear in the right order.
- A Give up round shows `Gave up` on the board.
- An Unlimited round and a 0-point Timed round add nothing.
- Runs are still there after restarting the app.

## Out of scope

- A game switcher on the Personal bests screen.
- An Unlimited board.
- Per-match bests.
- Clearing personal runs.
- Reopening a finished pitch after the app is killed.
- Online leaderboards.

## Follow-through

In the M6 PR:

- Add the Personal bests screen to the M6 section of `CHECKLIST.md` and tick the M6 boxes.
- Update the local progress notes in `PLAN.md` to describe `progress.sqlite`, `lineup_runs`, and the ranking rules.
