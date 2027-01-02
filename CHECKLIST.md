# The Great Football Quiz — Checklist

> Track ticket progress here. Tick the matching boxes in that ticket's PR, before merge.
> Product goals and milestone outcomes live in [`PLAN.md`](PLAN.md).

---

## MVP

### M0 — Repo & app shell

- [x] Expo TypeScript app named/branded **The Great Football Quiz**.
- [x] Basic navigation stub (Home).
- [x] EAS (or local) **Android installable build** path documented.
- [x] **Test:** app opens on Android emulator + one APK install on phone.

### M1 — Content pipeline (PL; start with a 15-match 2024/25 Big Six slice)

Broken into reviewable tickets (each = branch + PR):

#### M1.1 — Schema + empty DB

- [x] SQLite schema for competitions, seasons, clubs, players, aliases, matches, lineups.
- [x] Curated-safe upsert helpers (re-import must not overwrite hand fixes).
- [x] Script to create empty `assets/content.sqlite`.
- [x] **Test:** empty DB opens; upsert smoke test preserves curated fields.

#### M1.2 — API client

- [x] API-Football TypeScript client, env key, rate-limit/backoff, `.env.example`.
- [x] **Test:** dry-fetch PL fixtures for one season (logged, not necessarily written).

#### M1.3 — Import pipeline

- [x] Import clubs/players/matches/lineups/formations for **15** finished **2024/25** Big Six vs Big Six games (all 6 clubs represented). Free tier cannot access 2025/26.
- [x] Idempotent upserts by stable API IDs; curated fields preserved.
- [x] **Test:** re-run import without duplicates or clobbering curated edits.

#### M1.4 — Validate + ship

- [x] Validation CLI (counts, missing 11+11, missing formations).
- [x] Generate/ship filled `assets/content.sqlite`.
- [x] **Test:** report looks sane; spot-check 2–3 known matches.

### M2 — Match picker

Broken into reviewable tickets (each = branch + PR):

#### M2.1 — Content read path

- [x] Install `expo-sqlite` and open bundled `assets/content.sqlite` in the app.
- [x] Typed reads for matches and seasons through a `src/content/` module.
- [x] **Test:** simulator shows 15 matches loaded; query smoke covers list, team search, and season filter.

#### M2.2 — Match picker

- [x] List/search matches (team name, season).
- [x] Random match from the current filter, falling back to all imported matches if the filter is empty.
- [x] Live caption under Random naming the current pool.
- [x] Match stub after a pick (teams, date, season, score).
- [x] **Test:** find a club’s games; Random returns imported fixtures only.

### M3 — Pitch UI + lineup reveal (no guessing yet)

Broken into reviewable tickets (each = branch + PR):

#### M3.1 — Lineup read + slot placement

- [x] Typed reads for both lineups of a match through `src/content/`.
- [x] Place 22 slots from the API grid when present; fall back to the formation string when a side’s grid is missing.
- [x] Keep the match header and add a temporary 22-slot readout.
- [x] **Test:** lineup smoke covers 11+11 reads, grid parse, home/away mapping, and formation fallback; simulator shows the readout.

#### M3.2 — Pitch + debug reveal

- [x] Render both formations / 22 blank slots on one vertical pitch (home at the bottom, away at the top).
- [x] Reveal names control for layout QA, visible on the M3 match screen.
- [x] Persist each player’s football pitch name; keep full `display_name` for later use.
- [x] **Test:** several matches look correct on phone-sized screens; reveal shows all 22 pitch names.

#### M3.3 — Match kit colors

- [x] Store each side’s match kit colors from the lineup import: outfield and goalkeeper primary and border.
- [x] Paint all 11 markers with that side’s outfield kit colors, including the keeper.
- [x] If a side’s outfield primary is missing, cream that whole side. If a border is missing, outline with the primary.
- [x] Re-import and ship `assets/content.sqlite`.
- [x] **Test:** several matches show distinct kits, including a white kit and a close color pair; names stay readable on reveal.

#### M3.4 — Shirt markers + larger names

- [x] Replace pitch dots with shirt icons that keep the M3.3 kit fill and border.
- [x] Make revealed pitch names a bit larger and inside the pitch; names with a space or hyphen may take two lines.
- [x] **Test:** shirts and names stay readable on phone-sized screens, including a white kit and a close color pair.

### M4 — Guessing + name matcher

Broken into reviewable tickets (each = branch + PR):

#### M4.1 — Name matcher + accepted names

- [x] Match a guess against a match’s 22 players, ignoring capitals, accents, spaces, and hyphens: found, already found, be more specific, or not found.
- [x] Allow typos by name length: none up to 4 letters, 1 for 5–7, 2 for 8 or more. An exact match wins over a typo match.
- [x] Add a hand-checked names file for the current players. A first name alone counts only when the player goes by it.
- [x] Update and ship `assets/content.sqlite` with the corrected names.
- [x] **Test:** unit tests in CI cover surname, accents, typo, mononym, ambiguous surname, and first name alone; re-import keeps the names file; reveal shows corrected names.

#### M4.2 — Guess input

- [x] Single input under the pitch; correct guesses fill slots; progress X/22.
- [x] The input and pitch stay usable with the keyboard open.
- [x] **Test:** play one match on emulator; intentional typos/accents behave as designed.

### M5 — Modes, timer, scoring, hints, give up

Broken into reviewable tickets (each = branch + PR):

#### M5.1 — Modes, timer, scoring

- [x] Mode pick before the match list.
- [x] Timed clock and live score. Unlimited shows neither score nor clock.
- [x] 22/22 ends guessing and shows `Found all players`. Timed keeps the final score and stopped clock above.
- [x] **Test:** play both modes on the simulator; 22/22 shows the score.

#### M5.2 — Hints

- [x] Select an empty shirt, then **Hint**. First letter of the shirt name.
- [x] Tapping a found shirt shows `14 Thierry Henry` and clears any empty-shirt selection.
- [x] Hinted finds award 50.
- [x] **Test:** hint a shirt, find that player, score 50 for him.

#### M5.3 — Give up and the finished pitch

- [x] Give up, confirmed Back, backgrounding, and locking end the round.
- [x] Finished pitch shows all 22 names; misses look different.
- [x] Remove **Reveal names**.
- [x] **Test:** full round both modes on phone APK.

### M6 — Personal bests

- [x] Persist Timed runs above 0 in `progress.sqlite`; overall Timed top 10. Unlimited has no top 10.
- [x] Place line on the finished pitch only when in top 10.
- [x] Personal bests screen from Home lists the Timed top 10.
- [x] **Test:** force a few scores; order and place line correct; survives app restart.

### M7 — UI redesign

Before the redesign (code health, separate PR):

- [x] Move the round logic (timer, guessing, hints, round end, saving) out of `src/app/lineup/[matchId].tsx` into its own hook, with no behavior change.
- [x] Update the Expo packages to the versions `npx expo-doctor` expects, and remove `newArchEnabled` from `app.json`.
- [x] **Test:** full round in both modes on the simulator.

Redesign:

- [ ] Apply the later visual design across the Lineup flow. Details wait for that design.
- [ ] Define shared buttons, text styles, and colors. Today each screen repeats its own, including hardcoded `rgba(...)` colors and font names.
- [ ] Add a Back button to the match list, like the other screens have.
- [ ] Give the match list's error screen a retry and a way back.
- [ ] Show a load error on the match screen when loading fails. Today it says `Match not found.`
- [ ] Add screen reader labels to the shirts on the pitch. Unfound shirts have none today. The label must not give away the player.
- [ ] **Test:** the redesigned screens still run the M2–M6 flow on simulator.

### M8 — Coverage probe

- [ ] One paid API month. Probe every accessible season, including older history, for the 31 competitions on the `PLAN.md` priority list. Aim to cover all seasons of every listed competition.
- [ ] Record seasons, lineup coverage, formation/grid coverage, whether a match has a full 11+11, and how far back each competition goes.
- [ ] Write the probe report. It lists usable matches for M9. If coverage, quota, or shipped DB size forces a cut, keep higher-priority items from the `PLAN.md` list.
- [ ] Last: plan later expansions from the probe, including leftover seasons, incomplete matches, and anything that was out of reach.
- [ ] **Test:** the report lists usable seasons and matches, coverage gaps, any cuts by priority, and the later expansion plan.

### M9 — Expand database

- [ ] Import every usable match from the M8 probe, all seasons, in the `PLAN.md` priority order. A usable match has a full 11+11. If the full dump cannot ship, cut from the bottom of that list.
- [ ] Add league and season filters for the larger catalog.
- [ ] Re-check match search with more clubs: each word can match either team, so `man city` would also return Manchester United vs Leicester City.
- [ ] Store each club’s home, away, and third kit colors per season. They only need to make sense for the club and not clash; exact match-day kits are not required.
- [ ] After import, paint each match from that kit book, then keep API colors only as a hint.
- [ ] Flag matches whose two sides are the same or too close, and review only those matches.
- [ ] Keep reviewed match kits behind `kit_curated` so a re-import cannot restore a clash.
- [ ] Keep hand fixes (names, aliases, formations, kits, and lineup starters, positions, and shirt numbers) in repo files that every import applies, so they survive a re-import or a database rebuild.
- [ ] Check that the longest player and club names stay readable on an Android phone, on the pitch and in personal bests. Android ignores `minimumFontScale`, so long names can shrink too far.
- [ ] Measure shipped DB size. Update snapshot checks with the larger DB: expected counts, clubs, seasons, and spot-check fixtures.
- [ ] **Test:** re-import stays idempotent; validation fails a shipped clash; kits stay distinct; picker can filter by league and season.

### M10 — Polish for store-ready Lineup MVP

- [ ] Empty/error states, keyboard UX, basic accessibility, app icon/splash, English copy pass.
- [ ] Content version shown in settings (for support).
- [ ] Release checklist: Play + App Store assets, privacy text (offline, no accounts).
- [ ] **Test:** release-candidate APK/IPA; full playtest on physical Android; iOS Simulator + device if available.

### M11 — Public release

- [ ] Submit Google Play + App Store.
- [ ] Tag content + app version together.

---

## Post-MVP

Track expansions as separate releases. Order below is suggested, not rigid.

### Content & Lineup expansions

- [ ] Import any competition, season, or match that the M9 catalog left out, if later coverage or appetite supports it.
- [ ] Other 2nd tiers where lineup coverage is solid.
- [ ] Free-tier periodic updates for leagues you already track.
- [ ] **Classics / featured** match flag + short curated list (hand and/or heuristics).
- [ ] Richer aliases (known one-names, common misspellings) without accepting slang nicknames by default.
- [ ] Optional: per-slot position guessing later.

### Game 2 — Guess the Crest

- [ ] Club crest assets (licensed / owned pipeline) + local files.
- [ ] Type club name with same forgiving matcher.
- [ ] Rounds (~10); score = accuracy + speed.
- [ ] Continent (and later country) filters.

### Game 3 — Geography

- [ ] Crest and/or stadium photo → tap country on map.
- [ ] Continent filter → show **that continent’s map only**.
- [ ] Rounds (~10); score = accuracy + speed.
- [ ] Evaluate map library early on a spike (Expo-friendly).

### Game 4 — Guess the player by career path

Working title only — rename before shipping.

- [ ] Show a player’s club career path (ordered clubs / spells; exact UI TBD).
- [ ] Type the player’s name with the same forgiving matcher.
- [ ] Rounds (~10); score = accuracy + speed.
- [ ] Data: derive from owned transfers/career history (import + curated); filters TBD (league/era).
- [ ] Spec + name the mode properly before implementation.

### Platform & product

- [ ] **i18n:** Hebrew + RTL first; then Spanish, French, Portuguese, Russian, Arabic, …
- [ ] Localized club/player **aliases** per language where needed.
- [ ] Online accounts + display names.
- [ ] **Online leaderboards** (separate from My best runs).
- [ ] Optional submit-to-online after a run when logged in.
- [ ] Monetization revisit only if traction (ads / IAP / etc.) — not designed now.
- [ ] On-demand content packs if app binary grows too large (DB + images).
- [ ] Settings: clear personal runs, content version, legal.

### Engineering hygiene (ongoing)

- [ ] Content schema migrations + versioning.
- [ ] Import dry-run / diff reports before applying.
- [ ] When the shipped DB grows, update snapshot checks with it: `scripts/content/import/slice.ts`, `validate.ts`, `validate-smoke.ts`, `query-smoke.ts`, and any PLAN test wording that still assumes the 15-match 2024/25 Big Six slice. Keep the scripts; change expected counts, clubs, seasons, and spot-check fixtures. The app reads live counts.
- [ ] When older seasons first introduce a real five-player line (`5-3-2`, `5-4-1`, `3-5-2`, or similar), open that match on the simulator and check the pitch: the line of 5 spans the width, narrower rows stay centered, and names remain readable.
- [ ] Matcher regression fixtures from real mis-guesses.
- [x] CI: lint and typecheck, unit tests, integration tests.
- [x] Manual GitHub Action that builds a test APK.
- [ ] Optional Maestro/Detox smoke later.
