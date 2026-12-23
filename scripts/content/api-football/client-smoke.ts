/**
 * Offline smoke test for rate-limit parsing + 429 backoff (mocked fetch).
 * No API key or network required.
 */
import {
  ApiFootballClient,
  ApiFootballError,
  MINUTE_WINDOW_MS,
  backoffDelayMs,
  hasApiErrors,
  isRateLimitError,
  parseRateLimitHeaders,
  parseRetryAfterMs,
} from './client';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function headerMap(entries: Record<string, string>) {
  const lower = new Map(
    Object.entries(entries).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    get(name: string): string | null {
      return lower.get(name.toLowerCase()) ?? null;
    },
  };
}

async function main(): Promise<void> {
  // --- parseRateLimitHeaders ---
  {
    const info = parseRateLimitHeaders(
      headerMap({
        'X-RateLimit-Limit': '10',
        'X-RateLimit-Remaining': '3',
        'x-ratelimit-requests-limit': '100',
        'x-ratelimit-requests-remaining': '87',
      }),
    );
    assert(info.minuteLimit === 10, 'minuteLimit');
    assert(info.minuteRemaining === 3, 'minuteRemaining');
    assert(info.dayLimit === 100, 'dayLimit');
    assert(info.dayRemaining === 87, 'dayRemaining');
  }

  assert(hasApiErrors([]) === false, 'empty errors array');
  assert(hasApiErrors({}) === false, 'empty errors object');
  assert(hasApiErrors({ token: 'invalid' }) === true, 'errors object');
  assert(hasApiErrors(['plan']) === true, 'errors array');
  assert(
    isRateLimitError({ rateLimit: 'Too many requests.' }) === true,
    'rateLimit envelope',
  );
  assert(isRateLimitError({ plan: 'no' }) === false, 'non-rateLimit envelope');

  // --- backoff stays within bounds ---
  {
    for (let i = 0; i < 20; i += 1) {
      const d = backoffDelayMs(0, 1000, 30_000);
      assert(d >= 250 && d <= 1000, `backoff attempt 0: ${d}`);
    }
    const late = backoffDelayMs(10, 1000, 5000);
    assert(late >= 250 && late <= 5000, `backoff capped: ${late}`);
  }

  // --- 429 retries then succeeds ---
  {
    const sleeps: number[] = [];
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      maxRetries: 3,
      throttleWhenMinuteRemainingAtOrBelow: -1, // disable throttle for this case
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        if (calls < 3) {
          return {
            ok: false,
            status: 429,
            headers: headerMap({
              'X-RateLimit-Limit': '10',
              'X-RateLimit-Remaining': '0',
              'x-ratelimit-requests-limit': '100',
              'x-ratelimit-requests-remaining': '50',
            }),
            text: async () => '',
            json: async () => ({}),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '9',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '49',
          }),
          text: async () =>
            JSON.stringify({
              get: 'fixtures',
              parameters: {},
              errors: [],
              results: 1,
              paging: { current: 1, total: 1 },
              response: [{ fixture: { id: 1 } }],
            }),
          json: async () => ({}),
        };
      },
    });

    const fixtures = await client.getFixtures({ league: 39, season: 2023 });
    assert(calls === 3, `expected 3 calls, got ${calls}`);
    // 429: one minute-window wait per retry, plus throttle while remaining is 0.
    const windowWaits = sleeps.filter((ms) => ms >= MINUTE_WINDOW_MS);
    assert(
      windowWaits.length === 2,
      `expected 2 minute-window waits, got ${JSON.stringify(sleeps)}`,
    );
    assert(fixtures.length === 1, 'fixture returned after retries');
    assert(client.lastRateLimit?.minuteRemaining === 9, 'rate limit updated');
  }

  // --- Retry-After header parser ---
  {
    assert(parseRetryAfterMs(headerMap({})) === null, 'missing Retry-After');
    assert(
      parseRetryAfterMs(headerMap({ 'Retry-After': '7' })) === 7000,
      'Retry-After seconds',
    );
  }

  // --- 429 honors Retry-After instead of a short jitter ---
  {
    const sleeps: number[] = [];
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      maxRetries: 2,
      throttleWhenMinuteRemainingAtOrBelow: -1,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return {
            ok: false,
            status: 429,
            headers: headerMap({
              'Retry-After': '7',
              'X-RateLimit-Limit': '10',
              'X-RateLimit-Remaining': '0',
              'x-ratelimit-requests-limit': '100',
              'x-ratelimit-requests-remaining': '50',
            }),
            text: async () => '',
            json: async () => ({}),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '9',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '49',
          }),
          text: async () =>
            JSON.stringify({
              get: 'fixtures',
              parameters: {},
              errors: [],
              results: 1,
              paging: { current: 1, total: 1 },
              response: [{ fixture: { id: 1 } }],
            }),
          json: async () => ({}),
        };
      },
    });

    await client.getFixtures({ league: 39, season: 2023 });
    assert(calls === 2, `expected 2 calls, got ${calls}`);
    assert(
      sleeps.includes(7000),
      `expected Retry-After wait of 7000ms, got ${JSON.stringify(sleeps)}`,
    );
  }

  // --- daily quota exhausted: fail without retrying ---
  {
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      maxRetries: 5,
      sleep: async () => {},
      fetchImpl: async () => {
        calls += 1;
        return {
          ok: false,
          status: 429,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '0',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '0',
          }),
          text: async () => '',
          json: async () => ({}),
        };
      },
    });

    let threw = false;
    try {
      await client.getFixtures({ league: 39, season: 2023 });
    } catch (err) {
      threw = true;
      assert(err instanceof ApiFootballError, 'ApiFootballError');
      assert(
        String(err.message).toLowerCase().includes('daily'),
        `expected daily quota error, got ${String(err.message)}`,
      );
    }
    assert(threw, 'expected daily quota 429 to throw');
    assert(calls === 1, `daily quota should not retry, got ${calls} calls`);
  }

  // --- API error envelope ---
  {
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      maxRetries: 0,
      sleep: async () => {},
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        headers: headerMap({}),
        text: async () =>
          JSON.stringify({
            get: 'fixtures',
            parameters: {},
            errors: { plan: 'not available' },
            results: 0,
            paging: { current: 1, total: 1 },
            response: [],
          }),
        json: async () => ({}),
      }),
    });

    let threw = false;
    try {
      await client.getFixtures({ league: 39, season: 2099 });
    } catch (err) {
      threw = true;
      assert(err instanceof ApiFootballError, 'ApiFootballError');
      assert(String(err.message).includes('not available'), 'error message');
    }
    assert(threw, 'expected API error envelope to throw');
  }

  // --- HTTP 200 with errors.rateLimit retries like 429 ---
  {
    const sleeps: number[] = [];
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      maxRetries: 2,
      throttleWhenMinuteRemainingAtOrBelow: -1,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return {
            ok: true,
            status: 200,
            headers: headerMap({
              'X-RateLimit-Limit': '10',
              'X-RateLimit-Remaining': '0',
              'x-ratelimit-requests-limit': '100',
              'x-ratelimit-requests-remaining': '50',
            }),
            text: async () =>
              JSON.stringify({
                get: 'fixtures',
                parameters: {},
                errors: {
                  rateLimit:
                    'Too many requests. Your rate limit is 10 requests per minute.',
                },
                results: 0,
                paging: { current: 1, total: 1 },
                response: [],
              }),
            json: async () => ({}),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '9',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '49',
          }),
          text: async () =>
            JSON.stringify({
              get: 'fixtures',
              parameters: {},
              errors: [],
              results: 1,
              paging: { current: 1, total: 1 },
              response: [{ fixture: { id: 1 } }],
            }),
          json: async () => ({}),
        };
      },
    });

    const fixtures = await client.getFixtures({ league: 39, season: 2024 });
    assert(calls === 2, `expected 2 calls after envelope rate limit, got ${calls}`);
    assert(
      sleeps.some((ms) => ms >= MINUTE_WINDOW_MS),
      `expected minute-window wait, got ${JSON.stringify(sleeps)}`,
    );
    assert(fixtures.length === 1, 'fixture returned after envelope rate-limit retry');
  }

  // --- throttle when minute remaining is low ---
  {
    const sleeps: number[] = [];
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      throttleWhenMinuteRemainingAtOrBelow: 1,
      throttlePauseMs: 1234,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        const remaining = calls === 1 ? '1' : '9';
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': remaining,
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '90',
          }),
          text: async () =>
            JSON.stringify({
              get: 'fixtures',
              parameters: {},
              errors: [],
              results: 0,
              paging: { current: 1, total: 1 },
              response: [],
            }),
          json: async () => ({}),
        };
      },
    });

    await client.getFixtures({ league: 39, season: 2023 });
    assert(sleeps.length === 0, 'no throttle before first response');
    await client.getFixtures({ league: 39, season: 2023 });
    // Compared as a string: TypeScript keeps `sleeps.length` narrowed to 0 from the assert above.
    assert(sleeps.join() === '1234', 'throttled before second call');
  }

  // --- remaining 0: wait out the minute window before the next call ---
  {
    const sleeps: number[] = [];
    let calls = 0;
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async () => {
        calls += 1;
        const remaining = calls === 1 ? '0' : '9';
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': remaining,
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '90',
          }),
          text: async () =>
            JSON.stringify({
              get: 'fixtures',
              parameters: {},
              errors: [],
              results: 0,
              paging: { current: 1, total: 1 },
              response: [],
            }),
          json: async () => ({}),
        };
      },
    });

    await client.getFixtures({ league: 39, season: 2023 });
    await client.getFixtures({ league: 39, season: 2023 });
    assert(
      sleeps.length === 1 && sleeps[0] === MINUTE_WINDOW_MS,
      `expected minute-window wait, got ${JSON.stringify(sleeps)}`,
    );
  }

  // --- team-season players paginates ---
  {
    const requested: string[] = [];
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      throttleWhenMinuteRemainingAtOrBelow: -1,
      sleep: async () => {},
      fetchImpl: async (url) => {
        requested.push(url);
        const page = new URL(url).searchParams.get('page') ?? '1';
        const id = page === '1' ? 11 : 22;
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '9',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '90',
          }),
          text: async () =>
            JSON.stringify({
              get: 'players',
              parameters: {},
              errors: [],
              results: 1,
              paging: { current: Number(page), total: 2 },
              response: [
                {
                  player: {
                    id,
                    name: `P. Player${id}`,
                    firstname: 'Pat',
                    lastname: `Player${id}`,
                  },
                },
              ],
            }),
          json: async () => ({}),
        };
      },
    });

    const players = await client.getTeamSeasonPlayers(42, 2024, 39);
    assert(players.length === 2, `expected 2 paginated players, got ${players.length}`);
    assert(players[0]?.id === 11 && players[1]?.id === 22, 'player pages concatenated');
    assert(requested.length === 2, `expected 2 player pages, got ${requested.length}`);
  }

  // --- free plan: never request /players page 4 ---
  {
    const pages: string[] = [];
    const client = new ApiFootballClient({
      apiKey: 'test-key',
      throttleWhenMinuteRemainingAtOrBelow: -1,
      sleep: async () => {},
      fetchImpl: async (url) => {
        const page = new URL(url).searchParams.get('page') ?? '1';
        pages.push(page);
        return {
          ok: true,
          status: 200,
          headers: headerMap({
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '9',
            'x-ratelimit-requests-limit': '100',
            'x-ratelimit-requests-remaining': '90',
          }),
          text: async () =>
            JSON.stringify({
              get: 'players',
              parameters: {},
              errors: [],
              results: 1,
              paging: { current: Number(page), total: 4 },
              response: [
                {
                  player: {
                    id: Number(page),
                    name: `P. Player${page}`,
                    firstname: 'Pat',
                    lastname: `Player${page}`,
                  },
                },
              ],
            }),
          json: async () => ({}),
        };
      },
    });

    const players = await client.getTeamSeasonPlayers(42, 2024, 39);
    assert(players.length === 3, `expected 3 capped pages, got ${players.length}`);
    assert(
      pages.join(',') === '1,2,3',
      `expected pages 1-3 only, got ${pages.join(',')}`,
    );
  }

  console.log('api-football client smoke-test passed');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
