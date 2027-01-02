# M7 UI Redesign

**Date:** 2027-01-02  
**Status:** Approved  
**Milestone:** M7 — UI redesign  
**Depends on:** M6 Personal bests

## Goal

Give every screen of the Lineup flow one look, built from shared fonts, colors, and components. Fix the gaps the older screens had: no Back button on the match list, no retry after a failed load, and no screen reader labels on the shirts.

## Locked decisions

| Topic | Decision |
|---|---|
| Shared look | Fonts, colors, and corner radius live in `src/theme/design.ts` |
| Fonts | Alfa Slab One for the app name on Home. Saira Extra Condensed for headings and big numbers. Saira Semi Condensed for the rest |
| Red | Only for ending the round |
| Match screen header | Two rows, described below |
| Unlimited header | No clock and no run score. The match score stays with the team names |
| Pitch size | Keeps its size when the keyboard opens, and scrolls instead |
| Random | Picks only from the matches shown. Off when none are shown |
| Match list order | Newest first |
| Personal best rows | Tapping one opens the run details |
| Hints in run details | Always both numbers: hints taken, and how many were on players found |
| Database | No change to `progress.sqlite` |

## Match screen

### Header

| Row | Timed | Unlimited |
|---|---|---|
| Top | **Give up**, clock in the middle, player count, run score | **Give up**, larger player count |
| Second | Teams and match score, with the match date on the right | Same |

A progress bar with one segment per player sits under both rows. After the round ends, a back arrow replaces **Give up** and the rest stays.

Team names stay at one size. A title too long for a narrow phone wraps to a second line. It must not use `adjustsFontSizeToFit`: Android ignores `minimumFontScale`, and with a set row height it shrank every title to 4pt.

### Pitch

- Names sit centered under their shirts.
- Tapping an unfound shirt opens a popup with **Show first letter**. In Timed it also says `50 points instead of 100`.
- Tapping a found shirt, or any shirt after the round, shows the full name and shirt number.
- Screen readers hear `Hidden Chelsea player` for an unfound shirt, plus the first letter once it is hinted. The label never gives away the player.

### Round end

- **Give up** asks first, in a box with the same red button.
- The result panel shows the top 10 place, or how the round ended. Under it are players found and missed, hints taken, and a way back. After all 22 in Timed it shows the name points and time bonus.

### Loading

A failed load says `Couldn’t load the match` and offers **Try again**. `Match not found` is only for a match that is not in the content.

## Match list

- Team search, **Random**, and a season picker that opens from the bottom.
- Each row shows both shirts, teams, goals, competition, and date.
- An empty result says `No matches found` and offers to clear the search or season. **Random** is faded and off.
- A failed load offers **Try again**. Back is always there.

The caption under **Random** from the M2 spec is gone, and so is its fallback to every match.

## Personal bests

Each row shows the rank, both teams with their goals, the match date, and the score. Ranks 1 to 3 have a gold, silver, or bronze circle.

The run details show the match, its score, competition, and date, then:

| Line | Example |
|---|---|
| Played | `2 Jan 2027` |
| Result | `Gave up, 9/22 found` |
| Time | `1:50` |
| Hints | `10 taken, 1 found` |
| Points for names | `850` |
| Time bonus | Only when all 22 were found |

**Play this match again** starts a new Timed round. Its way back says `Back to personal bests`.

### Hints found

Only the total number of hints is saved. The number found comes from the score:

```text
hints found = (players found * 100 - points for names) / 50
```

This works because every hinted find costs the same 50 points, so it also covers runs saved before M7. If the points per name ever change, save both numbers first, or older runs will show the wrong split.

## Testing

- `npm run content:bests-smoke` covers the score split and the hints line.
- `npm run content:random-smoke` covers Random, including an empty list.
- `npm run content:query-smoke` covers the queries behind the match list and run details.

The user tests the full flow in both modes on an Android phone.

## Out of scope

- App icon and splash screen (M10).
- League filter (M9).
- Checking longer player and club names on Android as the catalog grows (M9).
