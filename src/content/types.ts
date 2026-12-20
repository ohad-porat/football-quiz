export type Season = {
  year: number;
};

export type MatchSummary = {
  id: number;
  kickoffUtc: string | null;
  seasonYear: number;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};

export type MatchListFilters = {
  teamQuery?: string;
  seasonYear?: number;
};

export type MatchRow = {
  id: number;
  kickoffUtc: string | null;
  seasonYear: number;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};
