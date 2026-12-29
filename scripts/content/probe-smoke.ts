/**
 * Offline smoke test for the M8 probe: batching, resume, stops, and the report.
 * No API key or network required.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ApiFootballClient, type FetchLike } from './api-football/client';
import { PROBE_COMPETITIONS } from './probe/catalog';
import { resilientFetch, runProbe } from './probe/probe';
import { buildReport, checkMatch, reportMarkdown } from './probe/report';
import { ProbeStore, type ProbeMatch } from './probe/store';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function lineup(teamId: number, starters = 11, grid: string | null = '1:1') {
  return {
    team: { id: teamId, name: `Team ${teamId}`, logo: null },
    formation: '4-4-2',
    startXI: Array.from({ length: starters }, (_, i) => ({
      player: { id: teamId * 100 + i, name: `P${i}`, number: i, pos: 'M', grid },
    })),
    substitutes: [],
  };
}

function match(id: number, status = 'FT', lineups: unknown[] = [lineup(1), lineup(2)]): ProbeMatch {
  return {
    fixture: { id, status: { short: status } },
    teams: { home: { id: 1 }, away: { id: 2 } },
    lineups,
    players: ['kept as sent'],
  } as unknown as ProbeMatch;
}

/** 45 finished matches and one unplayed. 1002 has 10 starters, 1003 no positions, 1004 is never returned. */
const MATCHES = Array.from({ length: 46 }, (_, i) => {
  const id = 1000 + i;
  if (id === 1002) return match(id, 'FT', [lineup(1), lineup(2, 10)]);
  if (id === 1003) return match(id, 'AET', [lineup(1), lineup(2, 11, null)]);
  return match(id, id === 1045 ? 'NS' : 'FT');
});

function season(year: number, lineups = true) {
  return { year, coverage: { fixtures: { lineups } } };
}

function fakeApi(options: { quotaAfter?: number } = {}) {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    const url = new URL(input);
    urls.push(url);
    const q = url.searchParams;
    let response: unknown[] = [];
    let errors: unknown = [];
    if (options.quotaAfter !== undefined && urls.length > options.quotaAfter) {
      errors = { requests: 'You have reached the request limit for the day' };
    } else if (url.pathname === '/leagues') {
      response = PROBE_COMPETITIONS.map(({ id, name }) => ({
        league: { id, name },
        seasons: id === 39 ? [season(2010), season(2024), season(2027, false)] : [],
      }));
    } else if (q.get('season') === '2010') {
      errors = { plan: 'Free plans do not have access to this season' };
    } else if (q.has('season')) {
      response = MATCHES;
    } else {
      const ids = (q.get('ids') ?? q.get('id') ?? '').split('-').map(Number);
      response = MATCHES.filter((m) => ids.includes(m.fixture.id) && m.fixture.id !== 1004);
    }
    const body = JSON.stringify({ errors, response });
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => body,
      json: async () => JSON.parse(body) as unknown,
    };
  };
  return { urls, client: new ApiFootballClient({ apiKey: 'test', fetchImpl }) };
}

async function main(): Promise<void> {
  assert(PROBE_COMPETITIONS.length === 31, 'catalog has 31 competitions');
  assert(new Set(PROBE_COMPETITIONS.map((c) => c.id)).size === 31, 'catalog ids are unique');

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-smoke-'));
  try {
    const store = new ProbeStore(root);

    // Leagues, season list, one batch, then the cap.
    const first = fakeApi();
    const capped = await runProbe({ client: first.client, store, maxRequests: 3 });
    assert(capped.stopped === 'max-requests', `capped: ${capped.stopped}`);
    assert(first.urls.length === 3, `capped calls: ${first.urls.length}`);
    assert(first.urls[2].searchParams.get('ids')?.split('-').length === 20, 'batch of 20');
    assert(capped.matchesSaved === 19, `one of 20 not returned: ${capped.matchesSaved}`);
    const partial = buildReport(store).find((r) => r.season === 2024);
    assert(partial?.state === 'partial', `partial state: ${partial?.state}`);

    // Resume asks only for the remaining 25 finished matches, then the refused season.
    const second = fakeApi();
    const resumed = await runProbe({ client: second.client, store });
    assert(resumed.stopped === 'done', `resumed: ${resumed.stopped}`);
    assert(resumed.matchesSaved === 25, `resumed matches: ${resumed.matchesSaved}`);
    const asked = second.urls.flatMap((u) => u.searchParams.get('ids')?.split('-') ?? []);
    assert(asked.length === 25 && !asked.includes('1000'), 'saved matches are not asked again');
    assert(!asked.includes('1045'), 'unplayed match is not asked for');
    assert(resumed.refusedSeasons.join() === 'Premier League 2010', 'refused season is reported');

    // Only the refused season is retried once everything else is saved.
    const third = fakeApi();
    await runProbe({ client: third.client, store });
    assert(third.urls.length === 1, `rerun calls: ${third.urls.length}`);

    // Full response survives the round trip.
    const saved = [...store.readMatchFiles(39, 2024)].flatMap((f) => f.response);
    assert(
      JSON.stringify(saved.find((m) => m.fixture.id === 1000)) === JSON.stringify(MATCHES[0]),
      'response saved unchanged',
    );

    const rows = buildReport(store);
    const row = rows.find((r) => r.season === 2024);
    assert(row?.state === 'complete', `state: ${row?.state}`);
    assert(row.finished === 45 && row.checked === 44 && row.notReturned === 1, 'match counts');
    assert(row.usableIds.length === 43 && !row.usableIds.includes(1002), 'usable matches');
    assert(row.withGrid === 42, `with positions: ${row.withGrid}`);
    assert(rows.find((r) => r.season === 2010)?.state === 'not-fetched', 'refused stays open');
    assert(rows.find((r) => r.season === 2027)?.state === 'no-lineups', 'no-lineups season');
    assert(reportMarkdown(rows).includes('| Premier League | 2024 | complete | 45 | 44 | 43 | 42 |'), 'table row');

    // One match per call, and a daily quota stop.
    const singleStore = new ProbeStore(path.join(root, 'single'));
    const single = fakeApi({ quotaAfter: 4 });
    const quota = await runProbe({ client: single.client, store: singleStore, batchSize: 1 });
    assert(quota.stopped === 'daily-quota', `quota: ${quota.stopped}`);
    assert(quota.matchesSaved === 2, `saved before quota: ${quota.matchesSaved}`);
    assert(single.urls[2].searchParams.get('id') === '1000', 'single mode uses id');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  // Report checks.
  assert(!checkMatch(match(1, 'FT', [])).usable, 'no lineups');
  assert(!checkMatch(match(1, 'FT', [lineup(1), lineup(1)])).usable, 'same team twice');
  const noId = lineup(2);
  noId.startXI[0].player.id = 0;
  const check = checkMatch(match(1, 'FT', [lineup(1), noId]));
  assert(check.usable && !check.hasPlayerIds, 'missing player id');

  // Dropped connections are retried.
  let attempts = 0;
  const flaky = resilientFetch(
    (async () => {
      attempts += 1;
      if (attempts < 3) throw new TypeError('fetch failed');
      return new Response('{}');
    }) as typeof fetch,
    async () => {},
  );
  assert((await flaky('https://example.test')).ok && attempts === 3, 'retries dropped connections');

  console.log('probe smoke-test passed');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
