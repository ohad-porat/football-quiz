type PitchLabelPlayer = {
  playerId: number;
  displayName: string;
  pitchName: string;
};

function normalizePitchName(pitchName: string): string {
  return pitchName.trim().toLowerCase();
}

function initialLabel(player: PitchLabelPlayer): string {
  const initial = player.displayName.trim().charAt(0).toUpperCase();
  return initial ? `${initial}. ${player.pitchName}` : player.pitchName;
}

/** Pitch labels for one match: surname, or `T. Henry` when surnames collide. */
export function pitchLabelsForMatch(
  players: PitchLabelPlayer[],
): Map<number, string> {
  const counts = new Map<string, number>();
  for (const player of players) {
    const key = normalizePitchName(player.pitchName);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const labels = new Map<number, string>();
  for (const player of players) {
    const collides = (counts.get(normalizePitchName(player.pitchName)) ?? 0) > 1;
    labels.set(player.playerId, collides ? initialLabel(player) : player.pitchName);
  }

  const labelCounts = new Map<string, number>();
  for (const label of labels.values()) {
    const key = label.toLowerCase();
    labelCounts.set(key, (labelCounts.get(key) ?? 0) + 1);
  }

  for (const player of players) {
    const label = labels.get(player.playerId) ?? player.pitchName;
    if ((labelCounts.get(label.toLowerCase()) ?? 0) > 1) {
      labels.set(player.playerId, player.displayName);
    }
  }

  return labels;
}

/** Names with a break point wrap; a single word shrinks so it never splits mid-word. */
export function pitchLabelLayout(label: string): {
  lines: 1 | 2;
  shrinkToFit: boolean;
} {
  const breakable = /[ -]/.test(label.trim());
  return { lines: breakable ? 2 : 1, shrinkToFit: !breakable };
}
