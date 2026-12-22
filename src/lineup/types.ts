export type PlacementSource = 'grid' | 'formation';

export type PlacedSlot = {
  playerId: number;
  displayName: string;
  pitchName: string;
  sortOrder: number;
  source: PlacementSource;
  row: number;
  col: number;
  x: number;
  y: number;
};

export type PlacedMatch = {
  home: PlacedSlot[];
  away: PlacedSlot[];
};
