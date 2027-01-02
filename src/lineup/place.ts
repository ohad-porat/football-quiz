import type { LineupPlayer, MatchLineups, TeamLineup } from '../content/types';

import { parseFormationLines } from './formation';
import { parseGrid } from './parse-grid';
import type { PlacedMatch, PlacedSlot, PlacementSource } from './types';

/** Far enough in that a name fits centered under the widest shirts. */
export const X_INSET = 0.13;
export const Y_GOAL_INSET = 0.08;
export const Y_HALFWAY_INSET = 0.08;

type TeamPoint = {
  player: LineupPlayer;
  row: number;
  col: number;
  colNorm: number;
};

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function xFromColNorm(colNorm: number, mirror: boolean): number {
  const directed = mirror ? 1 - colNorm : colNorm;
  return lerp(X_INSET, 1 - X_INSET, directed);
}

function yFromRowNorm(rowNorm: number, side: 'home' | 'away'): number {
  if (side === 'home') {
    return lerp(1 - Y_GOAL_INSET, 0.5 + Y_HALFWAY_INSET, rowNorm);
  }
  return lerp(Y_GOAL_INSET, 0.5 - Y_HALFWAY_INSET, rowNorm);
}

function rowNorm(row: number, minRow: number, maxRow: number): number {
  if (maxRow === minRow) {
    return 0;
  }
  return (row - minRow) / (maxRow - minRow);
}

function centeredColNorm(
  indexFromLeft: number,
  rowWidth: number,
  sideWidth: number,
): number {
  if (sideWidth <= 1) {
    return 0.5;
  }

  const offset = (sideWidth - rowWidth) / 2;
  return (indexFromLeft + offset) / (sideWidth - 1);
}

function gridPoints(players: LineupPlayer[]): TeamPoint[] | null {
  const parsed = players.map((player) => {
    const grid = parseGrid(player.grid);
    return grid ? { player, row: grid.row, col: grid.col } : null;
  });

  if (parsed.some((point) => point === null)) {
    return null;
  }

  const points = parsed.filter(
    (point): point is { player: LineupPlayer; row: number; col: number } =>
      point !== null,
  );

  const colsByRow = new Map<number, number[]>();
  for (const point of points) {
    const cols = colsByRow.get(point.row) ?? [];
    cols.push(point.col);
    colsByRow.set(point.row, cols);
  }

  const sideWidth = Math.max(
    ...[...colsByRow.values()].map((cols) => Math.max(...cols) - Math.min(...cols) + 1),
  );

  return points.map((point) => {
    const cols = colsByRow.get(point.row) ?? [point.col];
    const minCol = Math.min(...cols);
    const maxCol = Math.max(...cols);
    return {
      ...point,
      colNorm: centeredColNorm(point.col - minCol, maxCol - minCol + 1, sideWidth),
    };
  });
}

function formationPoints(team: TeamLineup): TeamPoint[] {
  const lines = parseFormationLines(team.formation);
  const ordered = [...team.players].sort((a, b) => a.sortOrder - b.sortOrder);
  const keeper = ordered[0];
  if (!keeper) {
    return [];
  }

  const sideWidth = Math.max(1, ...lines);
  const points: TeamPoint[] = [
    {
      player: keeper,
      row: 1,
      col: 1,
      colNorm: centeredColNorm(0, 1, sideWidth),
    },
  ];

  let cursor = 1;
  lines.forEach((count, lineIndex) => {
    const linePlayers = ordered.slice(cursor, cursor + count);
    cursor += count;
    linePlayers.forEach((player, indexFromRight) => {
      const indexFromLeft = count - 1 - indexFromRight;
      points.push({
        player,
        row: lineIndex + 2,
        col: indexFromLeft + 1,
        colNorm: centeredColNorm(indexFromLeft, count, sideWidth),
      });
    });
  });

  return points;
}

function placeSide(team: TeamLineup, side: 'home' | 'away'): PlacedSlot[] {
  const grid = gridPoints(team.players);
  const source: PlacementSource = grid ? 'grid' : 'formation';
  const points = grid ?? formationPoints(team);
  const rows = points.map((point) => point.row);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);
  const mirror = side === 'away';

  return points
    .map((point) => ({
      playerId: point.player.playerId,
      displayName: point.player.displayName,
      pitchName: point.player.pitchName,
      sortOrder: point.player.sortOrder,
      source,
      row: point.row,
      col: point.col,
      x: xFromColNorm(point.colNorm, mirror),
      y: yFromRowNorm(rowNorm(point.row, minRow, maxRow), side),
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function placeMatchLineups(lineups: MatchLineups): PlacedMatch {
  return {
    home: placeSide(lineups.home, 'home'),
    away: placeSide(lineups.away, 'away'),
  };
}
