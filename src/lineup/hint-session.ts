const SHIRT_SIZE = 24;
const CHIP_GAP = 4;

export function hintLetter(pitchName: string): string {
  const letter = pitchName.trim().charAt(0);
  return letter ? letter.toUpperCase() : '';
}

export function foundInspectMessage(player: {
  displayName: string;
  shirtNumber: number | null;
}): string {
  return player.shirtNumber === null
    ? player.displayName
    : `${player.shirtNumber} ${player.displayName}`;
}

export type ChipKind = 'hint' | 'inspect';

export function chipKind(
  playerId: number,
  foundIds: ReadonlySet<number>,
  hintedIds: ReadonlySet<number>,
  roundOver = false,
): ChipKind | null {
  if (roundOver || foundIds.has(playerId)) {
    return 'inspect';
  }
  if (hintedIds.has(playerId)) {
    return null;
  }
  return 'hint';
}

export type TapPitchInput = {
  playerId: number;
  foundIds: ReadonlySet<number>;
  hintedIds: ReadonlySet<number>;
  openId: number | null;
  roundOver?: boolean;
};

export type TapPitchResult = {
  openId: number | null;
};

export function tapPitchSlot(input: TapPitchInput): TapPitchResult {
  if (chipKind(input.playerId, input.foundIds, input.hintedIds, input.roundOver) === null) {
    return { openId: null };
  }
  if (input.openId === input.playerId) {
    return { openId: null };
  }
  return { openId: input.playerId };
}

export function dismissChip(): null {
  return null;
}

export function canHint(
  openId: number | null,
  foundIds: ReadonlySet<number>,
  hintedIds: ReadonlySet<number>,
  roundOver = false,
): boolean {
  return (
    openId !== null &&
    chipKind(openId, foundIds, hintedIds, roundOver) === 'hint'
  );
}

export function applyHint(
  openId: number | null,
  hintedIds: ReadonlySet<number>,
): { hintedIds: ReadonlySet<number>; openId: null } {
  if (openId === null) {
    return { hintedIds, openId: null };
  }
  return {
    hintedIds: new Set([...hintedIds, openId]),
    openId: null,
  };
}

export function chipSide(input: {
  slotX: number;
  pitchWidth: number;
  chipWidth: number;
}): 'left' | 'right' {
  if (input.pitchWidth <= 0 || input.chipWidth <= 0) {
    return 'right';
  }
  const shirtCenter = input.slotX * input.pitchWidth;
  const rightEdge = shirtCenter + SHIRT_SIZE / 2 + CHIP_GAP + input.chipWidth;
  return rightEdge > input.pitchWidth ? 'left' : 'right';
}
