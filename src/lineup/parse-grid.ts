export type GridPoint = {
  row: number;
  col: number;
};

const GRID_PATTERN = /^(\d+):(\d+)$/;

export function parseGrid(grid: string | null): GridPoint | null {
  if (grid === null) {
    return null;
  }

  const match = GRID_PATTERN.exec(grid.trim());
  if (!match) {
    return null;
  }

  const row = Number(match[1]);
  const col = Number(match[2]);
  if (row < 1 || col < 1) {
    return null;
  }

  return { row, col };
}
