---
description: App code layout, Expo Router, and offline content access
alwaysApply: true
---

# App code

Read `PLAN.md` before starting a new feature. Remaining ticket work lives in `CHECKLIST.md`.

Design specs for shipped features live in `docs/specs/`. Read the matching spec before changing how a feature behaves. Save new specs there. Specs are dated records: where one disagrees with `PLAN.md` or the code, the spec is out of date. Do not commit step-by-step implementation plans.

## Layout

- Screens live in `src/app/` (Expo Router). Keep game logic, matchers, DB access, and shared UI outside routes
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`
- Do not hand-create or edit `ios/` or `android/`; configure native behavior in `app.json` and config plugins

## Data

- The app is offline-first
- Quiz content is read from the bundled SQLite DB, not from a live API
- Personal bests / local progress stay on device (separate from future online leaderboards)

## Naming

In-app product name: **The Great Football Quiz** (repo name stays `football-quiz`).
