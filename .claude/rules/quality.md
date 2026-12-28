---
description: Checks required before calling work done
alwaysApply: true
---

# Quality

Before declaring a task done:

1. Run `npm run lint` and `npm run typecheck`
2. Run `npm test`. It runs every test script that CI runs, in a few seconds, with no network or API key

Skip these for documentation-only changes.

When adding a test script, add it to `test:unit` or `test:integration` in `package.json` and to the matching job in `.github/workflows/ci.yml`.

Do not skip or weaken CI to make a PR green.

Install Expo/native packages with `npx expo install <package>`, not plain `npm install`.
