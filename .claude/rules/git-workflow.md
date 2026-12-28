---
description: Git branch, PR, wrap-up, and merge conventions for this repo
alwaysApply: true
---

# Git workflow

Read `PLAN.md` before starting a new feature so work matches the current plan. Read `CHECKLIST.md` for remaining ticket work.

## Branches

Never commit code to `main`. Create a branch first and open a PR.

Documentation-only changes may be committed straight to `main`: Markdown files, including the rules in `.claude/rules/`. Cursor reads those same rules through links in `.cursor/rules/`, so edit them only in `.claude/rules/`. Anything else counts as code, including config, `package.json`, CI workflows, scripts, assets, and the content DB. If a change mixes docs and code, all of it goes through a PR.

Branch names must use a type prefix:

- `feat/` — new behavior or milestone work
- `fix/` — bug fixes
- `chore/` — tooling, deps, CI, repo hygiene
- `docs/` — documentation only
- `refactor/` — code change that does not change behavior

Use kebab-case after the prefix. Optional milestone slug is fine.

```text
# ✅ GOOD
feat/m2-match-picker
fix/alias-curated-promotion
chore/cursor-rules
docs/plan-checkboxes

# ❌ BAD
m1.1-schema
api-client
MyFeature
```

## Pull requests

- One ticket / milestone slice per PR
- Open a PR into `main`; only documentation-only changes may skip the PR
- Tick the matching `CHECKLIST.md` checkboxes in that ticket's PR, before merge

## Wrap-up

When the work is ready for review:

1. Run a code review: Bugbot in Cursor, `/code-review` in Claude Code. Report findings in chat only — do not post comments on GitHub. Skip the review for documentation-only changes, including `PLAN.md`, `CHECKLIST.md`, specs, and rules
2. Stop. The user reviews the findings and decides what to fix
3. After fixes (or a decision to ship as-is): tick the ticket checkboxes in `CHECKLIST.md`, then commit, push, open the PR
4. Wait until CI is green

Do **not** merge until the user confirms CI is green (or otherwise asks to merge).

## After the user confirms merge

1. Merge the PR on GitHub and delete the remote branch
2. Checkout `main`, pull, then delete the local branch

## Secrets

Never commit `.env` or API keys. Use `.env.example` for required variable names.
