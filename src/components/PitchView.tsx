import { StyleSheet, View } from 'react-native';

import { PitchSlot } from '@/components/PitchSlot';
import { pitchLabelsForMatch } from '@/lineup/pitch-label';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  home: PlacedSlot[];
  away: PlacedSlot[];
  revealed: boolean;
};

export function PitchView({ home, away, revealed }: Props) {
  const slots = [...away, ...home];
  const labels = pitchLabelsForMatch(slots);

  return (
    <View style={styles.pitch}>
      <View style={styles.halfway} />
      <View style={styles.centerCircle} />
      {slots.map((slot) => (
        <PitchSlot
          key={`${slot.playerId}-${slot.sortOrder}`}
          slot={slot}
          label={labels.get(slot.playerId) ?? slot.pitchName}
          revealed={revealed}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    aspectRatio: 0.68,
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
