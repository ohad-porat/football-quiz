/** Premier League on API-Football. */
export const PREMIER_LEAGUE_ID = 39;

export const API_FOOTBALL_BASE_URL = 'https://v3.football.api-sports.io';

export type ApiFootballEnvelope<T> = {
  get: string;
  parameters: Record<string, string>;
  errors: unknown;
  results: number;
  paging: { current: number; total: number };
  response: T;
};

export type RateLimitInfo = {
  /** Per-minute cap (`X-RateLimit-Limit`). */
  minuteLimit: number | null;
  /** Remaining calls this minute (`X-RateLimit-Remaining`). */
  minuteRemaining: number | null;
  /** Daily quota (`x-ratelimit-requests-limit`). */
  dayLimit: number | null;
  /** Remaining calls today (`x-ratelimit-requests-remaining`). */
  dayRemaining: number | null;
};

export type FixturesQuery = {
  league?: number;
  season?: number;
  id?: number;
  ids?: string;
  team?: number;
  date?: string;
  from?: string;
  to?: string;
  round?: string;
  status?: string;
  timezone?: string;
  live?: string;
  last?: number;
  next?: number;
  venue?: number;
};

export type ApiFootballTeamRef = {
  id: number;
  name: string;
  logo: string | null;
  winner: boolean | null;
};

export type ApiFootballPlayerProfile = {
  id: number;
  name: string;
  firstname: string | null;
  lastname: string | null;
};

export type ApiFootballPlayersEntry = {
  player: ApiFootballPlayerProfile;
};

export type ApiFootballLineupPlayer = {
  id: number;
  name: string;
  number: number | null;
  pos: string | null;
  grid: string | null;
};

export type ApiFootballLineup = {
  team: {
    id: number;
    name: string;
    logo: string | null;
    colors?: {
      player?: {
        primary?: string | null;
        number?: string | null;
        border?: string | null;
      } | null;
      goalkeeper?: {
        primary?: string | null;
        number?: string | null;
        border?: string | null;
      } | null;
    } | null;
  };
  formation: string | null;
  startXI: Array<{ player: ApiFootballLineupPlayer }>;
  substitutes: Array<{ player: ApiFootballLineupPlayer }>;
};

export type ApiFootballFixture = {
  fixture: {
    id: number;
    referee: string | null;
    timezone: string;
    date: string;
    timestamp: number;
    venue: {
      id: number | null;
      name: string | null;
      city: string | null;
    };
    status: {
      long: string;
      short: string;
      elapsed: number | null;
      extra: number | null;
    };
  };
  league: {
    id: number;
    name: string;
    country: string;
    logo: string | null;
    flag: string | null;
    season: number;
    round: string;
  };
  teams: {
    home: ApiFootballTeamRef;
    away: ApiFootballTeamRef;
  };
  goals: {
    home: number | null;
    away: number | null;
  };
  score: {
    halftime: { home: number | null; away: number | null };
    fulltime: { home: number | null; away: number | null };
    extratime: { home: number | null; away: number | null };
    penalty: { home: number | null; away: number | null };
  };
};
