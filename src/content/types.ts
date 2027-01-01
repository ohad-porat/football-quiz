export type Season = {
  year: number;
};

export type MatchSummary = {
  id: number;
  apiFootballId: number;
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
  apiFootballId: number;
  kickoffUtc: string | null;
  seasonYear: number;
  homeClubName: string;
  awayClubName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};

/** What the personal bests need to know about the game behind a run. */
export type RunGame = {
  matchId: number;
  apiFootballId: number;
  competitionName: string;
  homeGoals: number | null;
  awayGoals: number | null;
};

export type MatchLook = {
  matchId: number;
  competitionName: string;
  homePrimary: string | null;
  awayPrimary: string | null;
};

export type LineupPlayer = {
  playerId: number;
  displayName: string;
  pitchName: string;
  acceptedNames: string[];
  shirtNumber: number | null;
  grid: string | null;
  sortOrder: number;
};

export type KitColors = {
  playerPrimary: string | null;
  playerBorder: string | null;
  gkPrimary: string | null;
  gkBorder: string | null;
};

export type TeamLineup = {
  clubName: string;
  formation: string | null;
  kits: KitColors;
  players: LineupPlayer[];
};

export type MatchLineups = {
  matchId: number;
  home: TeamLineup;
  away: TeamLineup;
};

export type MatchClubIdsRow = {
  homeClubId: number;
  awayClubId: number;
};

export type LineupSideRow = {
  clubId: number;
  clubName: string;
  formation: string | null;
  playerPrimary: string | null;
  playerBorder: string | null;
  gkPrimary: string | null;
  gkBorder: string | null;
};

export type LineupPlayerRow = {
  clubId: number;
  playerId: number;
  displayName: string;
  pitchName: string;
  curatedNames: string | null;
  shirtNumber: number | null;
  grid: string | null;
  sortOrder: number;
};
