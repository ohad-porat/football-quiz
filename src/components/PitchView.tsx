import { StyleSheet, View } from 'react-native';

import { PitchSlot } from '@/components/PitchSlot';
import type { KitColors } from '@/content/types';
import { markerPaintForSlot } from '@/lineup/kit-paint';
import { pitchLabelsForMatch } from '@/lineup/pitch-label';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  home: PlacedSlot[];
  away: PlacedSlot[];
  homeKits: KitColors;
  awayKits: KitColors;
  revealAll: boolean;
  foundIds: ReadonlySet<number>;
};

export function PitchView({ home, away, homeKits, awayKits, revealAll, foundIds }: Props) {
  const labels = pitchLabelsForMatch([...away, ...home]);

  return (
    <View style={styles.pitch}>
      <View style={styles.halfway} />
      <View style={styles.centerCircle} />
      {away.map((slot) => {
        const paint = markerPaintForSlot(slot.row, awayKits);
        return (
          <PitchSlot
            key={`${slot.playerId}-${slot.sortOrder}`}
            slot={slot}
            label={labels.get(slot.playerId) ?? slot.pitchName}
            revealed={revealAll || foundIds.has(slot.playerId)}
            fill={paint.fill}
            border={paint.border}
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
            revealed={revealAll || foundIds.has(slot.playerId)}
            fill={paint.fill}
            border={paint.border}
          />
        );
      })}
    </View>
  );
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
});
