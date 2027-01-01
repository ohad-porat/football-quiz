import type { PlacedMatch, PlacedSlot } from './types';

export type PitchPoint = {
  slot: PlacedSlot;
  side: 'home' | 'away';
  /** Center of the slot, 0 to 1. */
  x: number;
  y: number;
  /** Room before the next slot in the same row, as a share of the pitch width. */
  gap: number;
};

function rowsFromGoal(slots: PlacedSlot[]): Map<number, number> {
  const rows = [...new Set(slots.map((slot) => slot.row))].sort((a, b) => a - b);
  return new Map(rows.map((row, index) => [row, index]));
}

export function rowCount(slots: PlacedSlot[]): number {
  return Math.max(1, new Set(slots.map((slot) => slot.row)).size);
}

/** Both teams on one pitch. Each half is split evenly between that team's rows. */
export function fullPitchPoints(placed: PlacedMatch): PitchPoint[] {
  const points = (slots: PlacedSlot[], side: 'home' | 'away') => {
    const rows = rowsFromGoal(slots);
    return slots.map((slot) => {
      const depth = ((rows.get(slot.row) ?? 0) + 0.5) / rows.size / 2;
      const gap = Math.min(
        1,
        ...slots
          .filter((other) => other !== slot && other.row === slot.row)
          .map((other) => Math.abs(other.x - slot.x)),
      );
      return { slot, side, x: slot.x, y: side === 'home' ? 1 - depth : depth, gap };
    });
  };
  return [...points(placed.away, 'away'), ...points(placed.home, 'home')];
}
