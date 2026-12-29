import { PROBE_COMPETITIONS } from './catalog';
import { isFinishedMatch } from './probe';
import type { ProbeMatch, ProbeStore } from './store';

export type MatchCheck = {
  /** Both teams have 11 starters. This is the M9 definition of a usable match. */
  usable: boolean;
  /** Both formations and all 22 pitch positions are present. */
  hasGrid: boolean;
  /** All 22 starters have their own player id, which import needs. */
  hasPlayerIds: boolean;
};

export function checkMatch(match: ProbeMatch): MatchCheck {
  const lineups = match.lineups ?? [];
  const starters = lineups.flatMap((l) => l.startXI ?? []);
  const teams = new Set(lineups.map((l) => l.team.id));
  const usable =
    lineups.length === 2 &&
    teams.has(match.teams.home.id) &&
    teams.has(match.teams.away.id) &&
    lineups.every((l) => l.startXI?.length === 11);
  const ids = new Set(starters.map((s) => s.player.id).filter(Boolean));
  return {
    usable,
    hasGrid:
      usable && lineups.every((l) => l.formation) && starters.every((s) => s.player.grid),
    hasPlayerIds: usable && ids.size === 22,
  };
}

export type SeasonReport = {
  league: number;
  competition: string;
  season: number;
  /** 'no-lineups': the API marks the season as having none. 'not-fetched': no fixture list yet. */
  state: 'no-lineups' | 'not-fetched' | 'partial' | 'complete';
  finished: number;
  checked: number;
  notReturned: number;
  withGrid: number;
  missingPlayerIds: number;
  usableIds: number[];
};

export function buildReport(store: ProbeStore): SeasonReport[] {
  const leagues = store.readLeagues();
  if (!leagues) {
    throw new Error('No probe data yet. Run `npm run content:probe` first.');
  }
  const rows: SeasonReport[] = [];
  for (const { id, name } of PROBE_COMPETITIONS) {
    const seasons = leagues.find((l) => l.league.id === id)?.seasons ?? [];
    for (const { year, coverage } of [...seasons].sort((a, b) => b.year - a.year)) {
      const row: SeasonReport = {
        league: id,
        competition: name,
        season: year,
        state: coverage.fixtures.lineups ? 'not-fetched' : 'no-lineups',
        finished: 0,
        checked: 0,
        notReturned: 0,
        withGrid: 0,
        missingPlayerIds: 0,
        usableIds: [],
      };
      rows.push(row);
      const fixtures = store.readFixtures(id, year);
      if (!fixtures) {
        continue;
      }
      const requested = new Set<number>();
      for (const file of store.readMatchFiles(id, year)) {
        file.requested.forEach((matchId) => requested.add(matchId));
        row.checked += file.response.length;
        for (const match of file.response) {
          const check = checkMatch(match);
          if (check.usable) {
            row.usableIds.push(match.fixture.id);
            row.withGrid += check.hasGrid ? 1 : 0;
            row.missingPlayerIds += check.hasPlayerIds ? 0 : 1;
          }
        }
      }
      const finished = fixtures.filter(isFinishedMatch);
      row.finished = finished.length;
      row.notReturned = requested.size - row.checked;
      row.state = finished.every((f) => requested.has(f.fixture.id)) ? 'complete' : 'partial';
    }
  }
  return rows;
}

const STATE_LABEL: Record<SeasonReport['state'], string> = {
  'no-lineups': 'API lists no lineups',
  'not-fetched': 'not fetched',
  partial: 'partly checked',
  complete: 'complete',
};

export function reportMarkdown(rows: SeasonReport[]): string {
  const sum = (pick: (row: SeasonReport) => number) => rows.reduce((n, r) => n + pick(r), 0);
  const complete = rows.filter((r) => r.state === 'complete').length;
  return [
    '# M8 coverage probe report',
    '',
    `- Seasons fully checked: ${complete} of ${rows.length}`,
    `- Matches checked: ${sum((r) => r.checked)} of ${sum((r) => r.finished)} finished matches listed so far`,
    `- Usable (full 11+11): ${sum((r) => r.usableIds.length)}`,
    `- Usable, with formations and all 22 pitch positions: ${sum((r) => r.withGrid)}`,
    `- Usable, but with a missing or repeated player id: ${sum((r) => r.missingPlayerIds)}`,
    `- Asked for but not returned: ${sum((r) => r.notReturned)}`,
    '',
    '| Competition | Season | Status | Finished | Checked | Usable | With positions | Bad player ids | Not returned |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map(
      (r) =>
        `| ${r.competition} | ${r.season} | ${STATE_LABEL[r.state]} | ${r.finished} | ${r.checked} | ${r.usableIds.length} | ${r.withGrid} | ${r.missingPlayerIds} | ${r.notReturned} |`,
    ),
    '',
  ].join('\n');
}
