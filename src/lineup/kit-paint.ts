import type { KitColors } from '../content/types';
import { colors } from '../theme/colors';

export type MarkerPaint = {
  fill: string;
  border: string;
};

function hashed(hex: string): string {
  return `#${hex}`;
}

export function markerPaintForSlot(_row: number, kits: KitColors): MarkerPaint {
  const primary = kits.playerPrimary;
  const border = kits.playerBorder;
  if (!primary) {
    return { fill: colors.cream, border: colors.ink };
  }
  return {
    fill: hashed(primary),
    border: hashed(border ?? primary),
  };
}
