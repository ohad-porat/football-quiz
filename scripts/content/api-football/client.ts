import {
  API_FOOTBALL_BASE_URL,
  type ApiFootballEnvelope,
  type ApiFootballFixture,
  type FixturesQuery,
  type RateLimitInfo,
} from './types';

export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string> },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
  json(): Promise<unknown>;
}>;

export type SleepFn = (ms: number) => Promise<void>;

export type ApiFootballClientOptions = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
  sleep?: SleepFn;
  /** Max retries after HTTP 429 / transient 5xx. Default 5. */
  maxRetries?: number;
  /** When minute remaining is this low, pause before the next call. Default 1. */
  throttleWhenMinuteRemainingAtOrBelow?: number;
  /** Pause duration when throttling (ms). Default 6500 (~free tier 10/min). */
  throttlePauseMs?: number;
};

export class ApiFootballError extends Error {
  readonly status: number;
  readonly errors: unknown;
  readonly rateLimit: RateLimitInfo | null;

  constructor(
    message: string,
    status: number,
    errors: unknown = null,
    rateLimit: RateLimitInfo | null = null,
  ) {
    super(message);
    this.name = 'ApiFootballError';
    this.status = status;
    this.errors = errors;
    this.rateLimit = rateLimit;
  }
}

export function parseRateLimitHeaders(
  headers: { get(name: string): string | null },
): RateLimitInfo {
  const num = (name: string): number | null => {
    const raw = headers.get(name);
    if (raw == null || raw === '') {
      return null;
    }
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  // Header names are case-insensitive; try common variants.
  return {
    minuteLimit: num('x-ratelimit-limit'),
    minuteRemaining: num('x-ratelimit-remaining'),
    dayLimit: num('x-ratelimit-requests-limit'),
    dayRemaining: num('x-ratelimit-requests-remaining'),
  };
}

export function hasApiErrors(errors: unknown): boolean {
  if (errors == null) {
    return false;
  }
  if (Array.isArray(errors)) {
    return errors.length > 0;
  }
  if (typeof errors === 'object') {
    return Object.keys(errors as object).length > 0;
  }
  if (typeof errors === 'string') {
    return errors.length > 0;
  }
  return Boolean(errors);
}

export function formatApiErrors(errors: unknown): string {
  if (typeof errors === 'string') {
    return errors;
  }
  try {
    return JSON.stringify(errors);
  } catch {
    return String(errors);
  }
}

/** Exponential backoff with full jitter. Attempt is 0-based. */
export function backoffDelayMs(attempt: number, baseMs = 1000, maxMs = 30_000): number {
  const exp = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.floor(Math.random() * (exp + 1));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toQueryString(
  params: Record<string, string | number | boolean | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export class ApiFootballClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly sleep: SleepFn;
  private readonly maxRetries: number;
  private readonly throttleWhenMinuteRemainingAtOrBelow: number;
  private readonly throttlePauseMs: number;

  lastRateLimit: RateLimitInfo | null = null;

  constructor(options: ApiFootballClientOptions) {
    if (!options.apiKey.trim()) {
      throw new Error('ApiFootballClient requires a non-empty apiKey');
    }
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl ?? API_FOOTBALL_BASE_URL).replace(/\/$/, '');
    this.fetchImpl = options.fetchImpl ?? (globalThis.fetch as FetchLike);
    this.sleep = options.sleep ?? defaultSleep;
    this.maxRetries = options.maxRetries ?? 5;
    this.throttleWhenMinuteRemainingAtOrBelow =
      options.throttleWhenMinuteRemainingAtOrBelow ?? 1;
    this.throttlePauseMs = options.throttlePauseMs ?? 6500;
  }

  async getFixtures(query: FixturesQuery): Promise<ApiFootballFixture[]> {
    const envelope = await this.request<ApiFootballFixture[]>('/fixtures', {
      ...query,
    });
    return envelope.response;
  }

  async request<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
  ): Promise<ApiFootballEnvelope<T>> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}${toQueryString(params)}`;

    let attempt = 0;
    for (;;) {
      await this.maybeThrottle();

      const response = await this.fetchImpl(url, {
        method: 'GET',
        headers: {
          'x-apisports-key': this.apiKey,
          Accept: 'application/json',
        },
      });

      const rateLimit = parseRateLimitHeaders(response.headers);
      this.lastRateLimit = rateLimit;

      if (response.status === 429 || (response.status >= 500 && response.status <= 599)) {
        if (attempt >= this.maxRetries) {
          throw new ApiFootballError(
            `API-Football ${response.status} after ${attempt + 1} attempts`,
            response.status,
            null,
            rateLimit,
          );
        }
        const delay = backoffDelayMs(attempt);
        attempt += 1;
        await this.sleep(delay);
        continue;
      }

      const text = await response.text();
      let body: unknown;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        throw new ApiFootballError(
          `API-Football returned non-JSON (HTTP ${response.status})`,
          response.status,
          text.slice(0, 200),
          rateLimit,
        );
      }

      const envelope = body as ApiFootballEnvelope<T> | null;
      if (!response.ok) {
        throw new ApiFootballError(
          `API-Football HTTP ${response.status}`,
          response.status,
          envelope?.errors ?? body,
          rateLimit,
        );
      }

      if (envelope && hasApiErrors(envelope.errors)) {
        throw new ApiFootballError(
          `API-Football error: ${formatApiErrors(envelope.errors)}`,
          response.status,
          envelope.errors,
          rateLimit,
        );
      }

      if (!envelope || envelope.response === undefined) {
        throw new ApiFootballError(
          'API-Football response missing `response` field',
          response.status,
          body,
          rateLimit,
        );
      }

      return envelope;
    }
  }

  private async maybeThrottle(): Promise<void> {
    const info = this.lastRateLimit;
    if (!info) {
      return;
    }
    if (
      info.minuteRemaining != null &&
      info.minuteRemaining <= this.throttleWhenMinuteRemainingAtOrBelow
    ) {
      await this.sleep(this.throttlePauseMs);
    }
  }
}
