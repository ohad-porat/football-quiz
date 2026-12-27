import { Pressable, StyleSheet, Text } from 'react-native';

import { Shirt } from '@/components/Shirt';
import { hintLetter } from '@/lineup/hint-session';
import { pitchLabelLayout } from '@/lineup/pitch-label';
import { X_INSET } from '@/lineup/place';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

const LABEL_WIDTH_PCT = X_INSET * 2 * 100;

type Props = {
  slot: PlacedSlot;
  label: string;
  revealed: boolean;
  hinted: boolean;
  selected: boolean;
  missed?: boolean;
  fill: string;
  border: string;
  onPress: () => void;
};

export function PitchSlot({
  slot,
  label,
  revealed,
  hinted,
  selected,
  missed = false,
  fill,
  border,
  onPress,
}: Props) {
  const shown = revealed ? label : hinted ? hintLetter(slot.pitchName) : null;
  const { lines, shrinkToFit } = pitchLabelLayout(shown ?? '');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.wrap,
        {
          left: `${slot.x * 100}%`,
          top: `${slot.y * 100}%`,
        },
        selected && styles.selected,
      ]}
    >
      <Shirt fill={fill} border={border} />
      {shown ? (
        <Text
          adjustsFontSizeToFit={shrinkToFit}
          minimumFontScale={0.55}
          numberOfLines={lines}
          style={[styles.name, missed && styles.missed]}
        >
          {shown}
        </Text>
      ) : null}
    </Pressable>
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
  selected: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  name: {
    width: '100%',
    fontFamily: 'DMSans_500Medium',
    fontSize: 11,
    lineHeight: 12,
    color: colors.cream,
    textAlign: 'center',
  },
  missed: {
    color: colors.missed,
  },
});
