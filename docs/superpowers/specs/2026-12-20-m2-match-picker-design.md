# M2 Match Picker Design

**Date:** 2026-12-20  
**Status:** Approved  
**Milestone:** M2 — Match picker  
**Depends on:** M1 shipped `assets/content.sqlite` (15 finished 2024/25 Big Six matches)

## Goal

Let a player open Guess the Lineup, find an imported match by team name or season, pick Random, and land on a simple match stub. M2 does not render the pitch or accept guesses.

## Locked decisions

| Topic | Decision |
|---|---|
| Tickets | Two PRs: **M2.1** content read path, then **M2.2** picker + stub |
| Data access | App reads the bundled SQLite snapshot through a `src/content/` module |
| Mode | Skip Timed/Unlimited; that stays in M5 |
| Search | Team name + season, as PLAN M2 says |
| After pick | Open a match stub with teams, date, season, and score when present |
| Random | Pick from the current filtered list; if that list is empty, pick from all imported matches. A live caption under **Random** names the current pool. |
| Out of scope | Pitch UI, guessing, scoring, date search, Classics/featured |

Start M2 from `main`.

## Tickets

### M2.1 — Content read path

Ship the ability to open `assets/content.sqlite` on device and read matches.

- Install `expo-sqlite` with `npx expo install expo-sqlite`.
- Bundle the existing `assets/content.sqlite`. If Metro does not treat `.sqlite` as an asset, add that extension.
- Open the bundled DB with Expo SQLite’s imported-asset path (`SQLiteProvider` + `assetSource`, or the equivalent open API from the SDK 58 docs).
- Add `src/content/` helpers that return typed match and season data. Screens do not run SQL.
- Prove it on simulator with a visible “15 matches loaded” readout on Home.

M2.1 does not need the real picker UI.

### M2.2 — Match picker

Ship the user-facing flow:

1. Home **Guess the Lineup** opens the picker.
2. Picker shows search, season control, match list, and **Random**.
3. Tapping a row or **Random** opens the match stub.

Replace the M2.1 readout with this flow.

## Architecture

```
Home
  → /lineup                 picker
    → /lineup/[matchId]     stub
         ↑
src/content/   open DB + typed queries
         ↑
assets/content.sqlite   read-only snapshot
```

- App content is offline and read-only.
- Routes stay in `src/app/`. Query code, types, and DB open logic stay outside `src/app/`.
- Import scripts keep using `better-sqlite3`. The app uses `expo-sqlite`. Shared SQL lives in `src/content/queries.ts`. Node tests execute that SQL with `better-sqlite3` against the shipped DB. The app repository executes the same SQL with `expo-sqlite`.
- Lineups stay unread until M3.

### Content module

Suggested files:

- `src/content/types.ts` — `Season`, `MatchSummary`
- `src/content/queries.ts` — SQL strings and row mapping
- `src/content/repository.ts` — `listSeasons`, `listMatches`, `getMatch`, `countMatches`
- `src/content/random.ts` — pick from filtered list, else all imported matches

`MatchSummary` fields:

- `id`
- `kickoffUtc`
- `seasonYear`
- `homeClubName`
- `awayClubName`
- `homeGoals` / `awayGoals` (nullable)

`listMatches` accepts optional `teamQuery` and `seasonYear`. Team search is case-insensitive substring match on home or away club name. Empty query returns the season’s matches, or all matches if no season is selected.

Season year `2024` displays as `2024/25`.

## Screens

### Home

Keep the current shell. **Guess the Lineup** navigates to `/lineup`.

### Picker (`/lineup`)

- Search field for team name.
- Season control listing imported seasons, plus an All option.
- Full match list on open. Current slice is 15 rows, so browsing does not need extra filters.
- Each row: home club, away club, date, score if present.
- **Random** button, with a live caption underneath that names the pool Random will use:
  - No team/season filter: `Random from all N imported matches`
  - Filter with matches: `Random from the N matches shown`
  - Filter with no matches: `No matches found. Random will pick from all N imported matches`
- `N` is the current count for that pool, not a hardcoded 15.

### Match stub (`/lineup/[matchId]`)

- Home vs away
- Calendar date from `kickoffUtc` (UTC date is enough for M2)
- Season
- Score when both goals are present
- Back to the picker

M3 replaces this screen with the pitch.

## Data flow

1. App launch opens the bundled content DB.
2. Picker loads seasons and matches through the content module.
3. Typing a team name or changing season reloads `listMatches`.
4. Row tap navigates to `/lineup/[matchId]`.
5. **Random** calls `listMatches` with the current filters. If that result is non-empty, pick one of those ids. If it is empty, pick from `listMatches` with no filters. Then open the stub.

## Empty and error states

- Content DB fails to open: picker shows a short error instead of an empty list.
- Search matches nothing: list says no matches found. The Random caption explains the fallback. **Random** still works via the all-imported fallback.
- Stub opened with a missing match id: show that the match was not found, plus a way back to the picker.

## Testing

### M2.1

- Simulator: app reports 15 matches loaded from the shipped DB.
- Node tests against `assets/content.sqlite`:
  - `countMatches` is 15
  - `listMatches` with no filters returns 15
  - team query `Arsenal` returns only matches involving Arsenal
  - season `2024` returns the current slice

### M2.2

- Search `Arsenal` and confirm only that club’s imported games appear.
- With no filter, the Random caption says it will pick from all imported matches.
- Search `Arsenal` and confirm the caption says Random will pick from the matches shown.
- **Random** returns a match from the 15-game slice.
- With a filter that matches nothing, the caption explains the fallback, and **Random** still opens a stub from the imported set.
- Open a stub from a row and from **Random**.

Run `npx expo lint` and `npx tsc --noEmit` before each PR is done.

## PLAN.md follow-through

When M2 PRs merge, tick the M2 checkboxes and record the two tickets under M2, the same way M1 was split.
