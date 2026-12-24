import type { GameMode } from './game-mode';

export const FULL_NAME_POINTS = 100;
export const HINTED_NAME_POINTS = 50;
export const TIME_BONUS_START = 800;
export const TIME_BONUS_PER_SECOND = 4;

export function namePoints(hinted: boolean): number {
  return hinted ? HINTED_NAME_POINTS : FULL_NAME_POINTS;
}

export function timeBonus(elapsedMs: number): number {
  const elapsedSeconds = Math.floor(Math.max(0, elapsedMs) / 1000);
  return Math.max(0, TIME_BONUS_START - TIME_BONUS_PER_SECOND * elapsedSeconds);
}

export function roundScore(input: {
  mode: GameMode;
  found: { hinted: boolean }[];
  completed: boolean;
  elapsedMs: number;
}): number {
  const names = input.found.reduce(
    (sum, player) => sum + namePoints(player.hinted),
    0,
  );
  if (input.mode === 'timed' && input.completed) {
    return names + timeBonus(input.elapsedMs);
  }
  return names;
}

export function nowMs(): number {
  return Date.now();
}

export function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, elapsedMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
