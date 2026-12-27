export type RoundEnd = 'playing' | 'complete' | 'gave-up';

export function finishCopy(end: RoundEnd): string | null {
  if (end === 'complete') {
    return 'Found all players';
  }
  if (end === 'gave-up') {
    return 'Gave up';
  }
  return null;
}

export function roundIsComplete(end: RoundEnd): boolean {
  return end === 'complete';
}

export function roundHasEnded(end: RoundEnd): boolean {
  return end !== 'playing';
}
