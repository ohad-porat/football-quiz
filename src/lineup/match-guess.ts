export type GuessPlayer = { playerId: number; acceptedNames: string[] };

export type GuessResult =
  | { kind: 'found'; playerId: number }
  | { kind: 'already-found'; playerId: number }
  | { kind: 'ambiguous' }
  | { kind: 'not-found' };

/** Letters NFKD does not split into a base letter and an accent. */
const FOLDED: Record<string, string> = {
  ø: 'o',
  ł: 'l',
  đ: 'd',
  æ: 'ae',
  ß: 'ss',
  ı: 'i',
};

export function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[øłđæßı]/g, (letter) => FOLDED[letter] ?? letter)
    .replace(/[\s\-‐'‘’.]/g, '');
}

function typoLimit(length: number): number {
  if (length <= 4) {
    return 0;
  }
  return length <= 7 ? 1 : 2;
}

/** Wrong, missing, and extra letters, plus swapped neighbors, each count once. */
function editDistance(a: string, b: string): number {
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2][j - 2] + 1);
      }
      row.push(best);
    }
    rows.push(row);
  }
  return rows[a.length][b.length];
}

/** Mistakes to the player's closest accepted name, or Infinity when none is close enough. */
function playerDistance(typed: string, player: GuessPlayer): number {
  let closest = Infinity;
  for (const accepted of player.acceptedNames) {
    const name = normalizeName(accepted);
    const mistakes = editDistance(typed, name);
    if (mistakes <= typoLimit(name.length)) {
      closest = Math.min(closest, mistakes);
    }
  }
  return closest;
}

export function matchGuess(
  guess: string,
  players: GuessPlayer[],
  foundIds: ReadonlySet<number>,
): GuessResult {
  const typed = normalizeName(guess);
  if (!typed) {
    return { kind: 'not-found' };
  }

  const scored = players.map((player) => ({
    playerId: player.playerId,
    distance: playerDistance(typed, player),
  }));
  const best = Math.min(...scored.map((entry) => entry.distance));
  if (best === Infinity) {
    return { kind: 'not-found' };
  }

  const [first, second] = scored.filter((entry) => entry.distance === best);
  if (second) {
    return { kind: 'ambiguous' };
  }
  return foundIds.has(first.playerId)
    ? { kind: 'already-found', playerId: first.playerId }
    : { kind: 'found', playerId: first.playerId };
}
