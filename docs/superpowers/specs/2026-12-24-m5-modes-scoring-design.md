# M5 Modes, Timer, Scoring, Hints, Give Up Design

**Date:** 2026-12-24  
**Status:** Approved  
**Milestone:** M5 — Modes, timer, scoring, hints, give up  
**Depends on:** M4.2 guess input on the match screen

## Goal

Play Guess the Lineup as Timed or Unlimited, with a live score, shirt hints, and a finished pitch after 22/22 or Give up.

## Locked decisions

| Topic | Decision |
|---|---|
| Tickets | Three: M5.1 modes/timer/score, M5.2 hints, M5.3 Give up and the finished pitch |
| Mode pick | After Guess the Lineup, before the match list |
| Timed | Running clock. Time bonus only on 22/22. No hard limit |
| Unlimited | Same guessing game. No clock, no elapsed time, no time bonus, no visible score |
| Name points | 100 if the slot was not hinted; 50 if it was |
| Misses | No point cost |
| Give up | No extra penalty. Keep earned name points. No time bonus |
| Hint | Tap an empty shirt to select it, then tap **Hint**. First letter of the shirt name |
| Hint cost | The tap costs nothing. A later find of that player awards 50 |
| Score visibility | Timed shows live score and the clock. Unlimited shows neither score nor time |
| Round end | Same match screen becomes the finished pitch |
| Misses on finish | All 22 names show. Missed names look different from found names |
| Leave | Back during a live round confirms like Give up. Backgrounding or locking ends the round immediately |
| After finish | Back to matches. Replay by picking a match again |
| Reveal names | Removed in M5.3 |
| Personal bests | M6 keeps an overall Timed top 10. Unlimited has no top 10 |
| Saved runs | M6. If the OS kills the app, M5 starts clean |

Starter numbers live in one scoring module and can be retuned after playtesting.

## Scoring

A pure TypeScript module in `src/lineup/`, with no database or UI code.

```ts
type GameMode = 'timed' | 'unlimited';

const FULL_NAME_POINTS = 100;
const HINTED_NAME_POINTS = 50;
const TIME_BONUS_START = 800;
const TIME_BONUS_PER_SECOND = 4;

function namePoints(hinted: boolean): number; // 100 or 50

function timeBonus(elapsedMs: number): number;
// max(0, 800 - 4 * floor(elapsedMs / 1000))

function roundScore(input: {
  mode: GameMode;
  found: { hinted: boolean }[];
  completed: boolean;
  elapsedMs: number;
}): number;
```

- Unlimited still computes name points internally, including 50 after a hint, but the match screen does not show that score.
- Timed score is the name-point sum, plus `timeBonus(elapsedMs)` only when `completed` is true. The match screen shows this score.
- Give up, Back, backgrounding, and locking set `completed` to false.
- Score is never negative.
- Elapsed seconds use whole seconds: 0–999 ms counts as 0 seconds of decay, 1000–1999 ms as 1, and so on.
- At 3:20 or later, the Timed bonus is 0. A finish still scores the name points.

Examples:

| Round | Score |
|---|---|
| Unlimited, 22/22, no hints | 2200 |
| Unlimited, 22/22, every slot hinted | 1100 |
| Timed, 22/22, no hints, 2:00 | 2200 + 320 = 2520 |
| Timed, 22/22, 4 hints, 2:00 | 2000 + 320 = 2320 |
| Timed, 22/22, no hints, 6:00 | 2200 |
| Give up after 10 full names, 2 hints used on found players, 1 unused hint | 10 × 100 + 2 × 50 = 1100 |

A fast Timed finish with a few hints can beat a slow Timed finish with none. Unlimited examples stay in the scoring module; the match screen does not show them.

## Flow

1. Home → **Guess the Lineup**.
2. Choose **Timed** or **Unlimited**.
3. Match list, search, and Random, same as M2. The chosen mode stays with every match open, including Random.
4. The match screen starts the round as soon as the lineups are ready. The Timed clock starts then.
5. Guess as in M4.2.
6. 22/22, Give up, confirmed Back, backgrounding, or locking ends the round on the same screen.

If the match route is opened with a missing or unknown mode, send the player back to mode pick.

Leaving mode pick goes Home. Leaving the match list goes back to mode pick.

## Match screen during a round

The M4.2 pitch, guess bar, count, and keyboard behavior stay.

Also on screen:

- Timed: live score next to the `X/22` count, and the running clock as `M:SS`.
- Unlimited: no score, no clock, and no elapsed time.
- From M5.2: **Hint**, disabled until an empty unhinted shirt is selected, and the line `Tap a shirt, then Hint`.
- From M5.3: **Give up**.

**Reveal names** stays through M5.1 and M5.2 for testing, and does not count anyone as found. M5.3 removes it.

The clock does not pause for the keyboard, hints, or a confirmation dialog. It stops when the round ends.

## Hints

- Tapping an empty shirt selects it. A stray tap only selects.
- The selected shirt looks distinct, with the accent outline.
- Tapping another empty shirt moves the selection.
- Tapping the selected shirt again clears the selection.
- **Hint** on a selected shirt shows the first letter of `pitch_name`, uppercased, such as `M` for Maguire.
- After the hint, selection clears and that shirt keeps the letter.
- Tapping a hinted empty shirt does not select it again.
- Tapping a found shirt shows `shirt_number` and `display_name` on the message line, such as `14 Thierry Henry`. If the number is missing, show the display name alone.
- Tapping a found shirt also clears any empty-shirt selection, so **Hint** turns off.
- Found players show the full shirt name, hinted or not.
- Hints are unlimited.
- Hinting does not change the score. Finding that player later awards 50.

## Give up, leaving, and the finished pitch

**Give up** is available for the whole live round. It asks `Give up and reveal the lineups?` with **Give up** and **Keep playing**.

**Back to matches** during a live round uses the same confirm. After confirm, the finished pitch stays on the match screen. A later Back goes to the match list.

Backgrounding or locking the phone ends a live round immediately. There is no confirm, because the app is already leaving the foreground. On return, the finished pitch, misses, and score are showing.

If the OS kills the app, M5 starts clean. Restoring a killed round belongs to M6.

When the round ends:

- The clock stops.
- Guessing, shirt selection, **Hint**, and **Give up** stop.
- The guess bar hides the input.
- 22/22 replaces the input with `Found all players`.
- Give up replaces the input with `Gave up`.
- Timed keeps the final score and stopped clock on the line above.
- Unlimited still shows no score.
- A finished Timed clock turns gold (`colors.accent`) on 22/22, and danger red after Give up.
- All 22 shirt names show.
- Found names use the current cream pitch label.
- Missed names use `colors.danger` (`#C45C4A`) so they read as missed.
- Timed shows the final score and elapsed time.
- Unlimited shows neither score nor time.
- **Back to matches** is the way out.
- There is no Play again control.

22/22 is a completed round: Timed includes the time bonus. Every other ending is incomplete: no time bonus, earned name points kept.

## Tickets

Each ticket is a branch and PR. Tick the matching `CHECKLIST.md` boxes in that ticket's PR.

### M5.1 — Modes, timer, scoring

- Mode pick before the match list.
- Timed clock and live score. Unlimited shows neither score nor clock.
- 22/22 ends guessing and replaces the input with `Found all players`. Timed keeps the final score and stopped gold clock on the line above.
- Scoring module and unit tests.
- **Reveal names** stays.
- Give up, leave-as-Give-up, and missed-name marking wait for M5.3.

### M5.2 — Hints

- Select an empty shirt, then **Hint**.
- First letter of the shirt name.
- Tapping a found shirt shows `14 Thierry Henry` and clears any empty-shirt selection.
- Hinted finds award 50.
- Live score uses the scoring module.

### M5.3 — Give up and the finished pitch

- **Give up**, confirmed Back, backgrounding, and locking.
- Finished pitch with missed names in danger color.
- Remove **Reveal names**.
- Update `PLAN.md` scoring, Give up, and personal-bests wording.
- Tick the M5 boxes.

## Code

| Unit | Does | Depends on |
|---|---|---|
| `src/lineup/score.ts` (new) | Name points, time bonus, round score | Nothing |
| `src/app/lineup/mode.tsx` (new) | Timed / Unlimited choice | Expo Router |
| `src/app/lineup/index.tsx` | Keeps the chosen mode on list and Random opens | Mode param |
| `src/app/lineup/[matchId].tsx` | Round state, clock, score, later hints and Give up | Score module, pitch, guess bar |
| `src/components/PitchView.tsx` / `PitchSlot.tsx` | Selection, hint letter, missed-name color | Round state |
| `src/components/GuessBar.tsx` | Live score, Timed clock, finished score | Round state |

Game rules stay in `src/lineup/`. Screens do not invent point values.

## Testing

A new script, `npm run content:score-smoke`, needs no database and runs in the CI unit test job. It covers:

- Full name 100, hinted name 50.
- Unlimited 22/22 with no hints is 2200; all hinted is 1100.
- Time bonus at 0:00 is 800, at 2:00 is 320, at 3:20 is 0, after that still 0.
- Timed 22/22 adds the bonus. Give up does not.
- Unlimited never adds a bonus.
- Whole-second decay.

Hint selection and finish-state rules that can live without UI get the same kind of unit coverage in M5.2 and M5.3.

Also run `npm run lint` and `npm run typecheck` after each ticket.

The user plays on the simulator after each ticket. M5's last test is a full round of both modes on a phone APK.

## Out of scope

- Saving runs and the Timed top 10 (M6).
- An Unlimited leaderboard.
- Play again on the finished pitch.
- Pause, a hard Timed limit, and a miss penalty.
- Animations, sounds, and vibration.

## Follow-through

When this spec is approved, split `CHECKLIST.md` into the three M5 tickets before M5.1 starts.

In the M5.3 PR:

- Replace the scoring and personal-records wording in `PLAN.md` with this design.
- Mark the open scoring and Give-up items in `PLAN.md` section 9 as decided.
- Tick the M5 boxes in `CHECKLIST.md`.
