import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PitchSlot } from '@/components/PitchSlot';
import type { KitColors } from '@/content/types';
import { chipSide } from '@/lineup/hint-session';
import { markerPaintForSlot } from '@/lineup/kit-paint';
import { pitchLabelsForMatch } from '@/lineup/pitch-label';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

const SHIRT_SIZE = 24;
const CHIP_GAP = 4;

type Chip = {
  kind: 'hint' | 'inspect';
  label: string;
};

type Props = {
  home: PlacedSlot[];
  away: PlacedSlot[];
  homeKits: KitColors;
  awayKits: KitColors;
  roundOver: boolean;
  foundIds: ReadonlySet<number>;
  hintedIds: ReadonlySet<number>;
  openId: number | null;
  chip: Chip | null;
  onSlotPress: (playerId: number) => void;
  onPitchPress: () => void;
  onHint: () => void;
};

export function PitchView({
  home,
  away,
  homeKits,
  awayKits,
  roundOver,
  foundIds,
  hintedIds,
  openId,
  chip,
  onSlotPress,
  onPitchPress,
  onHint,
}: Props) {
  const labels = pitchLabelsForMatch([...away, ...home]);
  const openSlot =
    openId === null
      ? undefined
      : [...away, ...home].find((slot) => slot.playerId === openId);
  const [pitchSize, setPitchSize] = useState({ width: 0, height: 0 });
  const [chipWidth, setChipWidth] = useState(0);

  return (
    <Pressable
      accessible={false}
      onPress={onPitchPress}
      onLayout={(event) => {
        setPitchSize({
          width: event.nativeEvent.layout.width,
          height: event.nativeEvent.layout.height,
        });
      }}
      style={styles.pitch}
    >
      <View pointerEvents="none" style={styles.halfway} />
      <View pointerEvents="none" style={styles.centerCircle} />
      {away.map((slot) => {
        const paint = markerPaintForSlot(slot.row, awayKits);
        return (
          <PitchSlot
            key={`${slot.playerId}-${slot.sortOrder}`}
            slot={slot}
            label={labels.get(slot.playerId) ?? slot.pitchName}
            revealed={roundOver || foundIds.has(slot.playerId)}
            hinted={hintedIds.has(slot.playerId)}
            selected={!roundOver && chip?.kind === 'hint' && openId === slot.playerId}
            missed={roundOver && !foundIds.has(slot.playerId)}
            fill={paint.fill}
            border={paint.border}
            onPress={() => onSlotPress(slot.playerId)}
          />
        );
      })}
      {home.map((slot) => {
        const paint = markerPaintForSlot(slot.row, homeKits);
        return (
          <PitchSlot
            key={`${slot.playerId}-${slot.sortOrder}`}
            slot={slot}
            label={labels.get(slot.playerId) ?? slot.pitchName}
            revealed={roundOver || foundIds.has(slot.playerId)}
            hinted={hintedIds.has(slot.playerId)}
            selected={!roundOver && chip?.kind === 'hint' && openId === slot.playerId}
            missed={roundOver && !foundIds.has(slot.playerId)}
            fill={paint.fill}
            border={paint.border}
            onPress={() => onSlotPress(slot.playerId)}
          />
        );
      })}
      {openSlot && chip ? (
        <Pressable
          accessibilityRole={chip.kind === 'hint' ? 'button' : 'text'}
          onLayout={(event) => setChipWidth(event.nativeEvent.layout.width)}
          onPress={chip.kind === 'hint' ? onHint : undefined}
          style={[
            styles.chip,
            chipPlacement({
              slot: openSlot,
              pitchWidth: pitchSize.width,
              pitchHeight: pitchSize.height,
              chipWidth,
            }),
          ]}
        >
          <Text style={styles.chipLabel}>{chip.label}</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function chipPlacement(input: {
  slot: PlacedSlot;
  pitchWidth: number;
  pitchHeight: number;
  chipWidth: number;
}): { left?: number; right?: number; top: number } {
  const top = Math.max(
    0,
    input.slot.y * input.pitchHeight - SHIRT_SIZE / 2,
  );
  if (
    chipSide({
      slotX: input.slot.x,
      pitchWidth: input.pitchWidth,
      chipWidth: input.chipWidth,
    }) === 'left'
  ) {
    return {
      right: input.pitchWidth - input.slot.x * input.pitchWidth + SHIRT_SIZE / 2 + CHIP_GAP,
      top,
    };
  }
  return {
    left: input.slot.x * input.pitchWidth + SHIRT_SIZE / 2 + CHIP_GAP,
    top,
  };
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    aspectRatio: 0.65,
    backgroundColor: colors.pitchMid,
    borderWidth: 2,
    borderColor: colors.cream,
    overflow: 'hidden',
  },
  halfway: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 2,
    backgroundColor: colors.cream,
  },
  centerCircle: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: colors.cream,
    top: '50%',
    left: '50%',
    marginTop: -36,
    marginLeft: -36,
  },
  chip: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.accent,
  },
  chipLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 13,
    color: colors.ink,
  },
});
