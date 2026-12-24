export type GameMode = 'timed' | 'unlimited';

export function parseGameMode(
  value: string | string[] | undefined,
): GameMode | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === 'timed' || raw === 'unlimited') {
    return raw;
  }
  return null;
}
