# M3 Pitch UI + Lineup Reveal Design

**Date:** 2026-12-21  
**Status:** Approved  
**Milestone:** M3 — Pitch UI + lineup reveal (no guessing yet)  
**Depends on:** M2 match picker and the shipped `assets/content.sqlite` (15 finished 2024/25 Big Six matches)

## Goal

Let a player open a picked match and see both formations as 22 empty slots on one vertical pitch. A reveal control shows names for layout QA. M3 does not accept guesses.

## Locked decisions

| Topic | Decision |
|---|---|
| Tickets | Two PRs: **M3.1** lineup read + placement, then **M3.2** pitch + name reveal |
| Data access | App reads lineups through `src/content/`. Placement math lives in `src/lineup/` |
| Pitch | One vertical pitch. Home at the bottom attacking up. Away at the top attacking down. Keepers at each end |
| Slots | Blank markers. No names and no shirt numbers until reveal |
| Reveal | **Reveal names** is visible on the M3 match screen in all builds, including phone APKs. Hide or remove it in a later milestone |
| Placement | Use API grid `row:col` when present. If a side has any missing or unreadable grid, place that whole side from the formation string |
| M3.1 screen | Keep the match header and add a temporary 22-slot readout |
| Simulator | Agent starts or reloads the simulator. The user does all click testing |
| Out of scope | Guessing, matcher, hints, scoring, timer, give up, personal bests |

Start M3 from `main`.

## Tickets

### M3.1 — Lineup read + slot placement

Ship typed lineup reads and slot placement.

- Add `getMatchLineups` through `src/content/`. Screens do not run SQL.
- Place 22 slots from grid, with formation fallback.
- Keep the M2 match header on `/lineup/[matchId]`.
- Add a temporary readout: each side’s formation, then each starter’s display name, raw grid, and placed team row/col.
- Node tests cover reads and placement against the shipped DB.

M3.1 does not draw the pitch.

### M3.2 — Pitch + debug reveal

Replace the stub and M3.1 readout with the pitch.

- Draw one vertical pitch and 22 blank markers from M3.1 coordinates.
- Show home name + formation under the pitch and away name + formation above it.
- Add **Reveal names** / **Hide names**. Reveal shows each starter’s football pitch name on the marker. Full `display_name` stays stored for later.
- Keep Back to the picker.

## Architecture

```
Home
  → /lineup                 picker
    → /lineup/[matchId]     M3.1 readout, then M3.2 pitch
         ↑
src/content/     getMatch + getMatchLineups
src/lineup/      parse grid, formation fallback, place slots
         ↑
assets/content.sqlite   read-only snapshot
```

- Routes stay in `src/app/`. Query code, types, and DB open logic stay in `src/content/`. Placement stays in `src/lineup/` and does not import React.
- Import scripts keep using `better-sqlite3`. The app uses `expo-sqlite`. Shared SQL lives in `src/content/`. Node tests execute that SQL with `better-sqlite3` against the shipped DB.
- Content schema and the shipped DB stay unchanged. No re-import.

### Content module

Add to the existing M2 files, or split only if a file grows unwieldy:

- `src/content/types.ts` — `LineupPlayer`, `TeamLineup`, `MatchLineups`
- `src/content/queries.ts` — SQL and row mapping for both sides of a match
- `src/content/repository.ts` — `getMatchLineups`
- `scripts/content/node-repository.ts` — same reads for Node smokes

`MatchLineups`:

- `matchId`
- `home` / `away`: `TeamLineup`

`TeamLineup`:

- `clubName`
- `formation` (nullable string from the DB)
- `players`: 11 `LineupPlayer` rows ordered by `sortOrder`

`LineupPlayer`:

- `playerId`
- `displayName`
- `shirtNumber` (nullable; unused on M3 markers)
- `grid` (nullable raw API string)
- `sortOrder`

`getMatchLineups` returns `null` when the match id is unknown, either side is missing, or a side does not have 11 starters. The screen uses `getMatch` to tell “Match not found” from “lineups unavailable”.

### Placement module

Suggested files:

- `src/lineup/parse-grid.ts` — parse `row:col`
- `src/lineup/formation.ts` — parse a formation string into line sizes
- `src/lineup/place.ts` — produce 11 placed slots per side, then map both sides onto the shared pitch
- `scripts/content/lineup-smoke.ts` — Node tests

A placed slot keeps `playerId`, `displayName`, `sortOrder`, source (`grid` or `formation`), team `row` / `col`, and pitch `x` / `y` in `0..1`.

Pitch coordinates: `x = 0` is screen left, `x = 1` is screen right, `y = 0` is the top of the pitch, `y = 1` is the bottom.

## Placement rules

### Grid path

A usable grid matches `^(\d+):(\d+)$` with row ≥ 1 and col ≥ 1.

API meaning:

- Row `1` is the keeper. Higher rows go toward that team’s attack.
- Column `1` is that team’s left, looking toward the opponent.

Use the grid path for a side only when every starter on that side has a usable grid.

Normalize rows using that side’s own min/max row, so a `4-3-3` (rows 1–4) and a `4-2-3-1` (rows 1–5) both fill their half. API-Football numbers columns within each row, so the side’s widest row sets the pitch width and every narrower row is centered inside that width. A one-player row sits in the horizontal center. A two-player row sits in the middle band, not on the touchlines. The same centering applies to formation fallback.

Shared-pitch mapping:

- **Home** keeper sits toward the bottom. Attack goes toward the center. Screen left = team left.
- **Away** keeper sits toward the top. Attack goes toward the center. Mirror both axes so that team’s left back stays on that team’s left.

Keep a margin so markers stay inside the pitch and off the halfway line. Home occupies the bottom half; away occupies the top half.

### Formation fallback

If any starter on a side lacks a usable grid, place that whole side from the formation string.

1. Parse `formation` by splitting on `-`. Each part must be a positive integer. The parts are the outfield lines from defense to attack and must sum to 10.
2. If parsing fails or the formation is missing, use `4-4-2`.
3. Place the keeper on row `1`, centered.
4. Place each outfield line on the next row. Within a line, take players in `sortOrder` after the keeper. In this slice, API startXI order runs from the team’s right to the team’s left, so the first player in a line is the rightmost.
5. Center each line inside the side’s widest line. A one-player line is centered. A two-player line sits in the middle band, not on the touchlines.

Then apply the same home/away mapping used by the grid path.

The current 15-match slice has a usable grid on all 330 starters. Fallback still ships in M3.1.

Current slice formations: `4-2-3-1`, `4-3-3`, `3-4-2-1`, `3-2-4-1`, `4-1-4-1`, `4-4-2`.

## Screens

### Match screen (`/lineup/[matchId]`)

Keep:

- Home vs away
- Calendar date from `kickoffUtc`
- Season
- Score when both goals are present
- Back to the picker

#### M3.1

Under the header, show the temporary readout for both sides. Include formation and, for each starter, display name, raw grid or `none`, and placed team row/col.

#### M3.2

Replace the readout with:

- Away club name and formation above the pitch
- One vertical pitch with 22 blank circular markers
- Home club name and formation below the pitch
- **Reveal names**. When on, each marker shows the stored football pitch name (`Saka`, `van Dijk`, `Son`). If two starters in the match share that pitch name, those markers use `T. Henry`. Full `displayName` stays in the DB for later. The control label becomes **Hide names**. Toggling off blanks the markers again

Names wrap or shrink so they stay readable on a phone-sized screen. Use the existing pitch colors.

## Data flow

1. Picker opens `/lineup/[matchId]`.
2. Screen loads `getMatch` and `getMatchLineups`.
3. Placement turns both lineups into 22 slots.
4. M3.1 renders the readout. M3.2 renders the pitch from the same slots.
5. Reveal only changes whether names are shown. It does not recompute placement.

## Empty and error states

- Invalid or unknown match id: keep today’s “Match not found” state and a way back to the picker.
- Match found, lineups missing or not 11+11: keep the header and show that lineups are unavailable.
- Content DB fails to open: same short error as app launch / picker.

## Testing

Agent runs lint, typecheck, and Node smokes, then starts or reloads the simulator. The user performs all click testing and reports findings.

### M3.1 automated

- Every shipped match returns home and away with 11+11 starters.
- Known fixture: Chelsea vs Manchester City has formations `4-2-3-1` and `3-2-4-1`, keepers on grid `1:1`.
- Grid parse accepts `2:4` and rejects empty, `2`, and `a:b`.
- Home keeper places toward the bottom half; away keeper toward the top half.
- Grid keepers and lone strikers are centered. A two-player pivot sits in the center. A three-player row sits inside a four-player row. A four-player or five-player row spans the pitch.
- Away left/right is mirrored: a home left-back and an away left-back sit on opposite screen sides when both attack the center.
- A side with one missing grid uses formation fallback for all 11 of that side.
- Missing or invalid formation falls back to `4-4-2`.

### M3.1 user click test

- Open a match from the list and from Random.
- Header still shows teams, date, season, and score when present.
- Readout lists two formations and 22 starters with placed row/col.
- Back returns to the picker.
- A bad match id still shows Match not found.

### M3.2 user click test

- Open several matches, including a `4-2-3-1`, a `4-3-3`, and a back-three such as Chelsea vs Manchester City (`3-2-4-1`).
- Both shapes sit on one vertical pitch: home keeper at the bottom, away keeper at the top.
- Markers start blank.
- **Reveal names** shows all 22 pitch names (`Saka`, `van Dijk`, `Son`, `Mac Allister`). **Hide names** blanks them again.
- Full display names stay in the DB even though the pitch uses the short label.
- On a phone-sized screen, markers stay on the pitch and revealed names stay readable.
- Back returns to the picker.

Run `npx expo lint`, `npx tsc --noEmit`, and `npm run typecheck` before each PR is done. If schema, import, or `assets/content.sqlite` changed, also run the content smokes and validation.

## CHECKLIST.md follow-through

After this spec and the implementation plan are written, keep the M3.1 / M3.2 split in `CHECKLIST.md`. Tick the matching checkboxes in each ticket PR, before merge.
