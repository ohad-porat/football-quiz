/**
 * Offline smoke test for rate-limit parsing + 429 backoff (mocked fetch).
 * No API key or network required.
 */
import {
  ApiFootballClient,
  ApiFootballError,
  backoffDelayMs,
  hasApiErrors,
  parseRateLimitHeaders,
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

  // --- backoff stays within bounds ---
  {
    for (let i = 0; i < 20; i += 1) {
      const d = backoffDelayMs(0, 1000, 30_000);
      assert(d >= 0 && d <= 1000, `backoff attempt 0: ${d}`);
    }
    const late = backoffDelayMs(10, 1000, 5000);
    assert(late >= 0 && late <= 5000, `backoff capped: ${late}`);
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
    assert(sleeps.length === 2, `expected 2 sleeps, got ${sleeps.length}`);
    assert(fixtures.length === 1, 'fixture returned after retries');
    assert(client.lastRateLimit?.minuteRemaining === 9, 'rate limit updated');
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
    assert(sleeps.length === 1 && sleeps[0] === 1234, 'throttled before second call');
  }

  console.log('api-football client smoke-test passed');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
