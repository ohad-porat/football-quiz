import { StyleSheet, Text, View } from 'react-native';

import { X_INSET } from '@/lineup/place';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

const LABEL_WIDTH_PCT = X_INSET * 2 * 100;

type Props = {
  slot: PlacedSlot;
  label: string;
  revealed: boolean;
  fill: string;
  border: string;
};

export function PitchSlot({ slot, label, revealed, fill, border }: Props) {
  return (
    <View
      style={[
        styles.wrap,
        {
          left: `${slot.x * 100}%`,
          top: `${slot.y * 100}%`,
        },
      ]}
    >
      <View style={[styles.marker, { backgroundColor: fill, borderColor: border }]} />
      {revealed ? (
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.55}
          numberOfLines={1}
          style={styles.name}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: `${LABEL_WIDTH_PCT}%`,
    marginLeft: `${-LABEL_WIDTH_PCT / 2}%`,
    marginTop: -10,
    alignItems: 'center',
  },
  marker: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.ink,
  },
  name: {
    marginTop: 2,
    width: '100%',
    fontFamily: 'DMSans_500Medium',
    fontSize: 9,
    lineHeight: 11,
    color: colors.cream,
    textAlign: 'center',
  },
});
