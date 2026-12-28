---
description: Agent starts the simulator; the user does click testing
alwaysApply: true
---

# Simulator testing

When a change affects app UI or runtime behavior:

1. Run the required lint, typecheck, and smoke checks.
2. Start or reload the iOS Simulator so the latest app is running.
3. Stop there. The user does all click testing and reports whether it works.

Do not tap, type, screenshot-loop, or drive the simulator UI unless the user asks.

Skip the simulator for docs-only, rule-only, or content-script work with no app runtime change.
