import { ApiFootballError, type ApiFootballClient, type FetchLike } from '../api-football/client';
import type { ApiFootballFixture } from '../api-football/types';
import { PROBE_COMPETITIONS } from './catalog';
import type { ProbeLeague, ProbeMatch, ProbeStore } from './store';

/** Most ids one `/fixtures?ids=` call accepts. */
export const MAX_BATCH_SIZE = 20;

const FINISHED = new Set(['FT', 'AET', 'PEN']);

export type ProbeOptions = {
  client: Pick<ApiFootballClient, 'request'>;
  store: ProbeStore;
  batchSize?: number;
  /** Stop after this many API calls. Client retries are not counted. */
  maxRequests?: number;
  leagueIds?: number[];
  seasons?: number[];
  log?: (line: string) => void;
};

export type ProbeResult = {
  requests: number;
  matchesSaved: number;
  /** Seasons the current API plan refused. Nothing is saved, so a later run retries them. */
  refusedSeasons: string[];
  stopped: 'done' | 'max-requests' | 'daily-quota';
};

class RequestCapReached extends Error {}

function apiErrorField(error: unknown, field: string): string | null {
  if (!(error instanceof ApiFootballError) || !error.errors || typeof error.errors !== 'object') {
    return null;
  }
  const value = (error.errors as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : null;
}

function isDailyQuota(error: unknown): boolean {
  return (
    error instanceof ApiFootballError &&
    (error.rateLimit?.dayRemaining === 0 || apiErrorField(error, 'requests') !== null)
  );
}

export function isFinishedMatch(fixture: ApiFootballFixture): boolean {
  return FINISHED.has(fixture.fixture.status.short);
}

/**
 * Save every finished match of the M8 catalog, in priority order and newest
 * season first. Anything already in the store is skipped, so a rerun resumes.
 */
export async function runProbe(options: ProbeOptions): Promise<ProbeResult> {
  const { client, store } = options;
  const batchSize = options.batchSize ?? MAX_BATCH_SIZE;
  const maxRequests = options.maxRequests ?? Infinity;
  const log = options.log ?? (() => {});
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
    throw new Error(`Batch size must be 1 to ${MAX_BATCH_SIZE}, got ${batchSize}`);
  }

  const result: ProbeResult = {
    requests: 0,
    matchesSaved: 0,
    refusedSeasons: [],
    stopped: 'done',
  };

  async function call<T>(path: string, params: Record<string, string | number>): Promise<T> {
    if (result.requests >= maxRequests) {
      throw new RequestCapReached();
    }
    result.requests += 1;
    return (await client.request<T>(path, params)).response;
  }

  async function probeSeason(league: number, season: number, label: string): Promise<void> {
    let fixtures = store.readFixtures(league, season);
    if (!fixtures) {
      try {
        fixtures = await call<ApiFootballFixture[]>('/fixtures', { league, season });
      } catch (error) {
        const refusal = apiErrorField(error, 'plan');
        if (refusal === null) {
          throw error;
        }
        result.refusedSeasons.push(label);
        log(`${label}: refused by the current plan (${refusal})`);
        return;
      }
      if (fixtures.length === 0) {
        throw new Error(`${label}: the API lists this season but returned no fixtures`);
      }
      store.writeFixtures(league, season, fixtures);
    }

    const done = new Set<number>();
    for (const file of store.readMatchFiles(league, season)) {
      file.requested.forEach((id) => done.add(id));
    }
    const finished = fixtures.filter(isFinishedMatch).map((f) => f.fixture.id);
    const todo = finished.filter((id) => !done.has(id));

    let saved = 0;
    try {
      for (let i = 0; i < todo.length; i += batchSize) {
        const requested = todo.slice(i, i + batchSize);
        const response = await call<ProbeMatch[]>(
          '/fixtures',
          batchSize === 1 ? { id: requested[0] } : { ids: requested.join('-') },
        );
        if (response.length === 0) {
          throw new Error(`${label}: no matches returned for ids ${requested.join('-')}`);
        }
        store.writeMatches(league, season, { requested, response });
        saved += response.length;
        result.matchesSaved += response.length;
      }
    } finally {
      log(
        `${label}: ${finished.length} finished, ${finished.length - todo.length} already saved, ${saved} saved now`,
      );
    }
  }

  try {
    let leagues = store.readLeagues();
    if (!leagues) {
      leagues = await call<ProbeLeague[]>('/leagues', {});
      store.writeLeagues(leagues);
    }
    for (const competition of PROBE_COMPETITIONS) {
      if (options.leagueIds && !options.leagueIds.includes(competition.id)) {
        continue;
      }
      const entry = leagues.find((l) => l.league.id === competition.id);
      if (!entry) {
        throw new Error(`${competition.name} (id ${competition.id}) is not in /leagues`);
      }
      const years = entry.seasons
        .filter((s) => s.coverage.fixtures.lineups)
        .map((s) => s.year)
        .filter((year) => !options.seasons || options.seasons.includes(year))
        .sort((a, b) => b - a);
      for (const year of years) {
        await probeSeason(competition.id, year, `${competition.name} ${year}`);
      }
    }
  } catch (error) {
    if (error instanceof RequestCapReached) {
      result.stopped = 'max-requests';
    } else if (isDailyQuota(error)) {
      result.stopped = 'daily-quota';
    } else {
      throw error;
    }
  }
  return result;
}

/** `fetch` with a timeout and retries for dropped connections, so a long run survives them. */
export function resilientFetch(
  fetchImpl: typeof fetch = fetch,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): FetchLike {
  return async (input, init) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const response = await fetchImpl(input, { ...init, signal: AbortSignal.timeout(60_000) });
        const text = await response.text();
        return {
          ok: response.ok,
          status: response.status,
          headers: response.headers,
          text: async () => text,
          json: async () => JSON.parse(text) as unknown,
        };
      } catch (error) {
        if (attempt >= 4) {
          throw error;
        }
        await sleep(2000 * 2 ** attempt);
      }
    }
  };
}
