export const DEFAULT_FORMATION_LINES = [4, 4, 2];

export function parseFormationLines(formation: string | null): number[] {
  if (formation === null) {
    return [...DEFAULT_FORMATION_LINES];
  }

  const parts = formation
    .trim()
    .split('-')
    .map((part) => Number(part));

  if (
    parts.length < 2 ||
    parts.some((part) => !Number.isInteger(part) || part < 1) ||
    parts.reduce((sum, part) => sum + part, 0) !== 10
  ) {
    return [...DEFAULT_FORMATION_LINES];
  }

  return parts;
}
