# The Great Football Quiz — Plan

> Working title in-app: **The Great Football Quiz** (may change before store release).  
> Repo / folder: `football-quiz`.  
> Status: **Approved.** Track ticket progress in [`CHECKLIST.md`](CHECKLIST.md) (tick in the ticket PR).

**Goal:** Ship an offline-first football quiz app (Android + iOS), starting with Guess the Lineup (Premier League), then expand games, competitions, languages, and online leaderboards in later releases.

---

## 1. Decisions locked in

| Topic | Decision |
|---|---|
| Platforms | Android + iOS; Mac-only development |
| Testing | Emulators day-to-day; **installable APK** for real-device / offline (not Expo Go); phone pass before store updates |
| First public release | Google Play **and** App Store |
| Monetization (v1) | Free — no ads, no IAP |
| Online | Offline only at first; **online leaderboards later**; no multiplayer / vs |
| Language (v1) | English UI + English-oriented names; **i18n later** (Hebrew + RTL, then more) |
| First game | **Guess the Lineup** only |
| First data | **Premier League only**. Dev slice first: **15** Big Six games from **2024/25** (free tier). M8 probes coverage; M9 expands with that paid-month dump of the M8 priority catalog. |
| Paid API | **Do not pay for MVP through M7.** M8–M9: one paid month, start on **Pro**, upgrade only if needed, then cancel; free for occasional catch-up |
| Match discovery | Browse/search + **Random** over imported set; **Classics / featured** later |
| Modes | **Timed** and **Unlimited** |
| Hints | Tap empty shirt, then **Show first letter**. First letter of the shirt name. Unlimited hints. Hint tap costs nothing; a later find of that player awards 50 |
| Give up | Always available. Confirm, then finished pitch. Keep earned name points. No extra penalty. No Timed bonus |
| Scoring | 100 per full name, 50 per hinted name. Timed bonus `max(0, 800 - 4 * floor(elapsedSeconds))` only on 22/22. Unlimited shows no score |
| Personal records | Overall Timed top 10 of every Timed run above 0, including Give up. Unlimited has no top 10. Each future game gets its own board |
| Display name | None locally; accounts + display name only when online boards exist |
| Positions | Formations on pitch only — **no** per-player position guessing in v1 |

---

## 2. Recommended stack (and why)

### App
- **Expo (React Native) + TypeScript**
  - One codebase for Android + iOS; EAS Build → APK/AAB/IPA for offline testing and stores.
  - Same language as the data pipeline; fastest path given product shape (content + rules, not ultra-custom native UI).
  - Flutter remains a viable alternative if Dart/UI craft were a primary goal; not the better default here.

### On-device data
- **SQLite** (e.g. `expo-sqlite` or equivalent)
  - Owns competitions, matches, lineups, players, aliases, later clubs/crests/stadiums metadata.
  - Plenty for multi-league history; not a substitute for a future **server** user DB.

### Media (later games; prepare mentally now)
- DB stores **paths / source URLs / hashes**; image bytes live on disk (bundled pack or downloaded cache).
- Runtime should work **offline** from local files once content is on device.

### Data tooling (local, manual)
- **Node/TypeScript scripts** in-repo:
  - Pull from **API-Football** (build-time only — not called by the app at runtime).
  - Normalize → **upsert** into SQLite (stable external IDs).
  - Never create duplicate players/clubs; never blindly overwrite hand-fixed fields.
- Occasional commands: `import-season`, `update-league`, `validate-db`, etc.

### Future online (not in MVP)
- Separate backend (auth + Postgres or similar) for users / global leaderboards.
- Keep **My best runs** (device) and **Online leaderboard** as separate UX surfaces forever.

---

## 3. Architecture (high level)

```
┌─────────────────────────────────────────────────────────┐
│  Dev machine                                            │
│  scripts/  →  API-Football  →  normalize/upsert         │
│                         ↓                               │
│              content.sqlite + asset manifest            │
└──────────────────────────┬──────────────────────────────┘
                           │ ship / bundle with app
                           ▼
┌─────────────────────────────────────────────────────────┐
│  Mobile app (Expo)                                      │
│  UI → game engine → name matcher → SQLite (read)        │
│  lineup_runs → progress.sqlite (write)                  │
└─────────────────────────────────────────────────────────┘
```

**Principles**
- App is offline-first; quiz content is a versioned snapshot you build and ship.
- Import is **idempotent**: re-running an import updates gaps, preserves curated overrides.
- Game rules (scoring, hints, matching) live in testable TypeScript modules, not only in UI.

---

## 4. Guess the Lineup — MVP product spec

### Flow
1. Home → Guess the Lineup.
2. Pick mode: Timed / Unlimited.
3. Pick match: search/browse (team, season, date) or Random.
4. See match info + both formations on a pitch (22 empty slots).
5. Type player names in any order; forgiving matcher fills the correct slot(s).
6. Hints: tap an empty shirt, then **Show first letter**, to show the first letter. A later find of that player awards 50.
7. Give up or complete → same match screen becomes the finished pitch: full lineups, misses, Timed score. Unlimited still shows no score.
8. Personal bests screen, opened from Home: Timed top 10 overall. Unlimited has no board. Each row shows rank, teams with their goals, match date, and score. Tapping a row opens the run details: result, time, hints taken and found, and how the score adds up. The finished pitch shows the run's place when it makes the top 10.

### Name matching (v1 rules)
Accept the shirt name, the full shown name, and extra names from `scripts/content/import/curated-names.ts`.

- A first name alone counts only when the player goes by it.
- Part of a surname does not count unless listed.
- Capitals, accents, spaces, hyphens, apostrophes, and periods are ignored.
- Typos by name length: none up to 4 letters, 1 for 5–7, 2 for 8 or more. An exact match wins.
- A guess that fits two players fills neither and asks for more detail.

### Scoring (tunable in `src/lineup/score.ts`)
- +100 per newly correct player.
- Hint: taking one costs nothing. Finding a hinted player later awards 50.
- Timed: on 22/22, add a time bonus of `max(0, 800 - 4 * floor(elapsedSeconds))`.
- Give up keeps earned name points and gets no time bonus.
- Unlimited: no time bonus and no visible score.

---

## 5. Data model (MVP sketch)

**Content (imported, mostly read-only in app)**
- `competitions` — e.g. Premier League
- `seasons`
- `clubs` — stable `api_football_id`, name, short name, optional crest path later
- `players` — stable id, display name, mononym flag, curated lock fields
- `player_aliases` — alternate spellings / surnames we accept
- `matches` — date, home/away, score optional, season, venue optional
- `match_lineups` — team, formation string, ordered/startXI with optional grid from API
- `content_meta` — schema/content version, import timestamps

**Curated overrides**
- Flag or side table so re-import **does not** clobber hand fixes (names, aliases, formations).

**Local player progress**
- `progress.sqlite`, separate from `content.sqlite`, which the app replaces on launch.
- `lineup_runs` — mode, match_api_football_id, home_club_name, away_club_name, kickoff_utc, score, duration_ms, found_count, hints_used, finished_at
- Every Timed run above 0 is kept. The top 10 is ordered by score, then 22/22 finishes, then shorter duration, then earlier run. Unlimited has no top 10.
- Future games get their own runs table and top 10.

**Images (post-MVP tables, same DB)**
- `clubs.crest_*`, `stadiums` + photo paths/URLs — metadata only in SQLite.

---

## 6. MVP milestones (build & test one at a time)

Each milestone should end with something you can run on **simulator** and, when relevant, an **APK on your phone**. Ticket splits, tests, and progress ticks live in [`CHECKLIST.md`](CHECKLIST.md).

### M0 — Repo & app shell
- Expo TypeScript app named/branded **The Great Football Quiz**.
- Basic navigation stub (Home).
- EAS (or local) **Android installable build** path documented.
- **Test:** app opens on Android emulator + one APK install on phone.

### M1 — Content pipeline (PL; start with a 15-match 2024/25 Big Six slice)
- SQLite schema, curated-safe upserts, and a shippable `assets/content.sqlite`.
- API-Football client (build-time only) and env key.
- Import clubs, players, matches, lineups, and formations for **15** finished **2024/25** Big Six vs Big Six games.
- Idempotent upserts by stable API IDs; curated fields preserved.
- Validation CLI (counts, missing 11+11, missing formations).
- **Test:** re-import without duplicates; report looks sane; spot-check 2–3 known matches.

### M2 — Match picker
- Open the bundled content DB in the app and read matches and seasons through `src/content/`.
- List/search matches (team name, season).
- Random match from the matches shown. Off when none are shown.
- Match stub after a pick (teams, date, season, score).
- **Test:** simulator shows loaded matches; find a club’s games; Random returns imported fixtures only.

### M3 — Pitch UI + lineup reveal (no guessing yet)
- Read both lineups and place 22 slots from the API grid when present; fall back to the formation string when a side’s grid is missing.
- Render both formations / 22 blank slots on one vertical pitch (home at the bottom, away at the top).
- Reveal names control for layout QA, visible on the M3 match screen.
- Paint all 11 markers with that side’s match kit colors; keepers use the same kit as the rest of the team. Fall back to cream when a primary is missing.
- Draw each player as a shirt in the kit colors, with larger pitch names; names with a space or hyphen may take two lines.
- **Test:** several matches look correct on phone-sized screens; reveal shows all 22 names; kits are distinct, including a white kit and a close color pair.

### M4 — Guessing + name matcher
- Single input; correct guesses fill slots; progress X/22.
- Unit tests for matching cases (surname, accents, typo, mononym, ambiguous surname).
- **Test:** play one match on emulator; intentional typos/accents behave as designed.

### M5 — Modes, timer, scoring, hints, give up
- Timed vs Unlimited.
- Select an empty shirt, then **Hint**, to reveal the first letter. Hinted finds award 50.
- Give up → same match screen becomes the finished pitch (full lineups, misses, Timed score).
- **Test:** full round both modes on phone APK.

### M6 — Personal bests
- Persist Timed runs above 0; overall Timed top 10. Unlimited has no top 10.
- Place line on the finished pitch only when in the top 10.
- Personal bests screen, opened from Home.
- **Test:** force a few scores; order and place line correct; survives app restart.

### M7 — UI redesign
- One visual design across the Lineup flow, with shared fonts, colors, and components. Details are in `docs/specs/2027-01-02-m7-ui-redesign-design.md`.
- **Test:** the redesigned screens still run the M2–M6 flow.

### M8 — Coverage probe
- One paid API month. Probe every accessible season, including older history, for the catalog below. Aim to cover **all seasons** of every listed competition.
- Record seasons, lineup coverage, formation/grid coverage, and whether a match has a full 11+11. Note how far back each competition actually goes.
- The probe report says which matches are usable. M9 imports every usable match, in this priority order. If coverage, quota, or shipped DB size forces a cut, keep higher-priority items and drop from the bottom of the list.
- Cup Winners' Cup is out of scope for now: API-Football has no catalog entry for it. League Cup is out of scope.
- Last: plan later expansions from the probe, including leftover seasons, incomplete matches, and anything that was out of reach.
- **Test:** the report lists usable seasons and matches, coverage gaps, any cuts by priority, and the later expansion plan.

Priority catalog, all seasons:

1. Premier League, La Liga, Serie A, Bundesliga, Ligue 1
2. World Cup, European Championship, Champions League
3. Europa League, Copa América
4. FA Cup, Championship
5. Ligat Ha'al, Israel State Cup
6. Eredivisie, Belgian Pro League, Primeira Liga
7. Brazilian Serie A, Argentine Liga Profesional
8. Conference League, UEFA Nations League
9. Copa del Rey, Coppa Italia, DFB-Pokal
10. MLS
11. Africa Cup of Nations, Saudi Pro League, J1 League
12. Süper Lig, Greek Super League, Liga MX

### M9 — Expand database
- Import every usable match from the M8 probe, all seasons, in the M8 priority order. A usable match has a full 11+11. If the full dump cannot ship, cut from the bottom of that list.
- Add league and season filters for the larger catalog.
- Add a season kit book per club, clash checks, and review only the flagged matches. Colors only need to make sense for the club and not clash; exact match-day kits are not required.
- Keep hand fixes (names, aliases, formations, kits, and lineup starters, positions, and shirt numbers) in repo files that every import applies, so they survive a re-import or a database rebuild.
- Measure shipped DB size. Update snapshot checks with the larger DB: expected counts, clubs, seasons, and spot-check fixtures.
- **Test:** re-import stays idempotent; validation passes; kits stay distinct; picker can filter by league and season.

### M10 — Polish for store-ready Lineup MVP
- Empty/error states, keyboard UX, basic accessibility, app icon/splash, English copy pass.
- Content version shown in settings (for support).
- Release checklist: Play + App Store assets, privacy text (offline, no accounts).
- **Test:** release-candidate APK/IPA; full playtest on physical Android; iOS Simulator + device if available.

### M11 — Public release
- Submit Google Play + App Store.
- Tag content + app version together.

**MVP done when:** public Lineup quiz, M9 catalog, offline, personal bests, both stores.

---

## 7. Post-MVP roadmap (do not lose these)

Track expansions as separate releases. Order below is suggested, not rigid.

Progress ticks for this roadmap live in [`CHECKLIST.md`](CHECKLIST.md).

### Content & Lineup expansions
- Import any competition, season, or match that the M9 catalog left out, if later coverage or appetite supports it.
- Other 2nd tiers where lineup coverage is solid.
- Free-tier periodic updates for leagues you already track.
- **Classics / featured** match flag + short curated list (hand and/or heuristics).
- Richer aliases (known one-names, common misspellings) without accepting slang nicknames by default.
- Optional: per-slot position guessing later.

### Game 2 — Guess the Crest
- Club crest assets (licensed / owned pipeline) + local files.
- Type club name with same forgiving matcher.
- Rounds (~10); score = accuracy + speed.
- Continent (and later country) filters.

### Game 3 — Geography
- Crest and/or stadium photo → tap country on map.
- Continent filter → show **that continent’s map only**.
- Rounds (~10); score = accuracy + speed.
- Evaluate map library early on a spike (Expo-friendly).

### Game 4 — Guess the player by career path
Working title only — rename before shipping.
- Show a player’s club career path (ordered clubs / spells; exact UI TBD).
- Type the player’s name with the same forgiving matcher.
- Rounds (~10); score = accuracy + speed.
- Data: derive from owned transfers/career history (import + curated); filters TBD (league/era).
- Spec + name the mode properly before implementation.

### Platform & product
- **i18n:** Hebrew + RTL first; then Spanish, French, Portuguese, Russian, Arabic, …
- Localized club/player **aliases** per language where needed.
- Online accounts + display names.
- **Online leaderboards** (separate from My best runs).
- Optional submit-to-online after a run when logged in.
- Monetization revisit only if traction (ads / IAP / etc.) — not designed now.
- On-demand content packs if app binary grows too large (DB + images).
- Settings: clear personal runs, content version, legal.

### Engineering hygiene (ongoing)
- Content schema migrations + versioning.
- Import dry-run / diff reports before applying.
- When the shipped DB grows, update snapshot checks with it: `scripts/content/import/slice.ts`, `validate.ts`, `validate-smoke.ts`, `query-smoke.ts`, and any PLAN test wording that still assumes the 15-match 2024/25 Big Six slice. Keep the scripts; change expected counts, clubs, seasons, and spot-check fixtures. The app reads live counts.
- Before a full-season import, add the season kit book and clash checks from M9.
- When older seasons first introduce a real five-player line (`5-3-2`, `5-4-1`, `3-5-2`, or similar), open that match on the simulator and check the pitch: the line of 5 spans the width, narrower rows stay centered, and names remain readable.
- Matcher regression fixtures from real mis-guesses.
- CI: lint and typecheck, unit tests, integration tests. A new test goes in the unit job if it needs no database, otherwise the integration job.
- Optional Maestro/Detox smoke later.

---

## 8. Tooling & workflow

| Need | Approach |
|---|---|
| Daily UI work | Android emulator + iOS Simulator on Mac |
| Offline / away from desk | **APK** from the **Android APK** GitHub Action, installed on phone |
| Secrets | `.env` / EAS secrets for API-Football key — gitignored |
| Quality | TypeScript strict, unit tests for matcher + scoring |
| Stores | EAS Submit when releasing |

### Android installable APK (offline / car testing)

Do **not** rely on Expo Go for away-from-desk testing. Build a test APK on GitHub:

1. Open **Actions → Android APK → Run workflow** and pick the branch to test (or run `gh workflow run android-apk.yml --ref <branch>`).
2. When the run finishes, download `football-quiz.apk` from its page (you must be signed in to GitHub; kept 14 days) and install it (may need “install unknown apps” allowed for the browser/file manager).
3. Day-to-day iteration: `npm start` + Android emulator / iOS Simulator. Rebuild the APK when you need a standalone binary again.

These APKs are signed with the debug key and are for testing only. EAS can still build one (`npm run build:android:apk`), but it has a different signing key, so uninstall the app before switching between the two.

Profiles in `eas.json`:
- `preview` → internal **APK** (phone testing)
- `development` → dev client (optional later)
- `production` → Play Store **AAB**

---

## 9. Open tweaks (decide during implementation, not blockers)

- Exact points per player / hint / time-bonus curve: decided in M5. 100 / 50 / `max(0, 800 - 4 * seconds)`.
- Ambiguous surname UX: decided in M4.2 (“Be more specific” above the input).
- Whether Give up in timed mode still writes a run: decided in M6. Any Timed run above 0 is saved and can make the top 10.
---

## Quick reference — release train

| Release | Ships |
|---|---|
| **MVP** | Lineup + M9 catalog + personal bests + both stores |
| **Content++** | Competitions, seasons, or matches left out of the M9 dump |
| **Crest** | Guess the Crest + continent filters |
| **Geography** | Map quiz + continent maps |
| **Career path** | Guess the player by club career (name TBD) |
| **Global** | i18n (HE first) |
| **Online** | Accounts + online leaderboards (local bests remain) |
