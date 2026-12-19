import {
  API_FOOTBALL_BASE_URL,
  type ApiFootballEnvelope,
  type ApiFootballFixture,
  type ApiFootballLineup,
  type ApiFootballPlayerProfile,
  type ApiFootballPlayersEntry,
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

/** API-Football per-minute windows last one minute. */
export const MINUTE_WINDOW_MS = 60_000;

/** Free API-Football plans reject `/players` pages above 3. */
export const FREE_PLAN_MAX_PLAYERS_PAGE = 3;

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

export function isRateLimitError(errors: unknown): boolean {
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) {
    return false;
  }
  const rateLimit = (errors as { rateLimit?: unknown }).rateLimit;
  return typeof rateLimit === 'string' && rateLimit.length > 0;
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

/** Exponential backoff with full jitter and a floor so retries never fire immediately. */
export function backoffDelayMs(
  attempt: number,
  baseMs = 1000,
  maxMs = 30_000,
  minMs = 250,
): number {
  const exp = Math.min(maxMs, baseMs * 2 ** attempt);
  const jittered = Math.floor(Math.random() * (exp + 1));
  return Math.max(minMs, jittered);
}

/**
 * Parse `Retry-After` as seconds or an HTTP date.
 * Returns null when the header is missing or unusable.
 */
export function parseRetryAfterMs(
  headers: { get(name: string): string | null },
  nowMs: number = Date.now(),
): number | null {
  const raw = headers.get('retry-after') ?? headers.get('Retry-After');
  if (raw == null || raw.trim() === '') {
    return null;
  }
  const trimmed = raw.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.floor(seconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, dateMs - nowMs);
  }
  return null;
}

export function rateLimitRetryDelayMs(
  status: number,
  attempt: number,
  headers: { get(name: string): string | null },
): number {
  if (status === 429) {
    const retryAfter = parseRetryAfterMs(headers);
    if (retryAfter != null) {
      return retryAfter;
    }
    return MINUTE_WINDOW_MS;
  }
  return backoffDelayMs(attempt);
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
  /** After a 429 wait, the next maybeThrottle would double-sleep on remaining=0. */
  private skipNextThrottle = false;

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

  async getFixtureLineups(fixtureId: number): Promise<ApiFootballLineup[]> {
    const envelope = await this.request<ApiFootballLineup[]>('/fixtures/lineups', {
      fixture: fixtureId,
    });
    return envelope.response;
  }

  async getTeamSeasonPlayers(
    teamId: number,
    season: number,
    leagueId: number,
  ): Promise<ApiFootballPlayerProfile[]> {
    const players: ApiFootballPlayerProfile[] = [];
    let page = 1;
    let total = 1;
    do {
      const envelope = await this.request<ApiFootballPlayersEntry[]>('/players', {
        team: teamId,
        season,
        league: leagueId,
        page,
      });
      for (const entry of envelope.response) {
        players.push(entry.player);
      }
      total = Math.min(
        envelope.paging?.total ?? 1,
        FREE_PLAN_MAX_PLAYERS_PAGE,
      );
      page += 1;
    } while (page <= total);
    return players;
  }

  async getPlayerProfile(playerId: number): Promise<ApiFootballPlayerProfile | null> {
    const envelope = await this.request<Array<{ player: ApiFootballPlayerProfile }>>(
      '/players/profiles',
      { player: playerId },
    );
    return envelope.response[0]?.player ?? null;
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

      if (response.status === 429 && rateLimit.dayRemaining === 0) {
        throw new ApiFootballError(
          'API-Football daily request quota exhausted',
          response.status,
          null,
          rateLimit,
        );
      }

      if (response.status === 429 || (response.status >= 500 && response.status <= 599)) {
        if (attempt >= this.maxRetries) {
          throw new ApiFootballError(
            `API-Football ${response.status} after ${attempt + 1} attempts`,
            response.status,
            null,
            rateLimit,
          );
        }
        const delay = rateLimitRetryDelayMs(
          response.status,
          attempt,
          response.headers,
        );
        attempt += 1;
        await this.sleep(delay);
        if (response.status === 429) {
          this.skipNextThrottle = true;
        }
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

      if (envelope && isRateLimitError(envelope.errors)) {
        if (rateLimit.dayRemaining === 0) {
          throw new ApiFootballError(
            'API-Football daily request quota exhausted',
            response.status,
            envelope.errors,
            rateLimit,
          );
        }
        if (attempt >= this.maxRetries) {
          throw new ApiFootballError(
            `API-Football rate limit after ${attempt + 1} attempts`,
            429,
            envelope.errors,
            rateLimit,
          );
        }
        const delay = rateLimitRetryDelayMs(429, attempt, response.headers);
        attempt += 1;
        await this.sleep(delay);
        this.skipNextThrottle = true;
        continue;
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
    if (this.skipNextThrottle) {
      this.skipNextThrottle = false;
      return;
    }
    const info = this.lastRateLimit;
    if (!info) {
      return;
    }
    if (info.minuteRemaining === 0) {
      await this.sleep(MINUTE_WINDOW_MS);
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
