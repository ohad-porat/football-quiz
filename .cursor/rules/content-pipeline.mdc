---
description: Owned SQLite content pipeline — no runtime API, curated-safe upserts
alwaysApply: true
---

# Content pipeline

Quiz data is owned locally. API-Football is a **build-time** hose only.

## Runtime

- The mobile app must not call API-Football (or any live sports API)
- Ship content as SQLite (`assets/content.sqlite` for now)
- Never bundle `API_FOOTBALL_KEY` in the app; it lives in gitignored `.env`

## Imports

- Upsert by stable API IDs (`api_football_id`); never duplicate clubs or players
- Re-imports must be idempotent
- Preserve hand fixes when curated flags are set:
  - clubs: `name_curated`
  - players: `display_name_curated` (also locks `pitch_name`)
  - formations: `formation_curated`
  - kits: `kit_curated` (rows listed in `scripts/content/import/curated-kits.ts` take that file's colors on every import; change them there, not in the DB)
  - aliases: `source = curated` is never demoted by import, except as below
 - player names: players listed in `scripts/content/import/curated-names.ts` take that file's shown name, shirt name, and curated aliases on every import; change them there, not in the DB
- Scripts live under `scripts/content/`, not in `src/app/`

## Destructive commands

`npm run content:init` deletes and recreates `assets/content.sqlite`. Do not run it once the DB is filled unless the user explicitly wants a reset.

## After changes

If schema, upserts, import, or the shipped DB changed, run the matching scripts:

- `npm run content:smoke`
- `npm run content:import-smoke`
- `npm run content:validate`
- `npm run content:validate-smoke`
