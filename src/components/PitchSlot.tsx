import { StyleSheet, Text, View } from 'react-native';

import { Shirt } from '@/components/Shirt';
import { pitchLabelLayout } from '@/lineup/pitch-label';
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
  const { lines, shrinkToFit } = pitchLabelLayout(label);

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
      <Shirt fill={fill} border={border} />
      {revealed ? (
        <Text
          adjustsFontSizeToFit={shrinkToFit}
          minimumFontScale={0.55}
          numberOfLines={lines}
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
    marginTop: -12,
    alignItems: 'center',
  },
  name: {
    width: '100%',
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    lineHeight: 12,
    color: colors.cream,
    textAlign: 'center',
  },
});
