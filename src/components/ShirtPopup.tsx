import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { FULL_NAME_POINTS, HINTED_NAME_POINTS } from '@/lineup/score';
import { design } from '@/theme/design';

export type Popup =
  | { kind: 'hint'; scored: boolean }
  | { kind: 'inspect'; displayName: string; shirtNumber: number | null };

type Props = {
  popup: Popup;
  anchorX: number;
  /** Where the popup's pointer ends when it opens above the shirt. */
  top: number;
  /** Where it starts when there is no room above. */
  below: number;
  pitchWidth: number;
  /** Top of the visible part of the pitch. */
  viewTop: number;
  onHint: () => void;
};

const POINTER = 10;

export function ShirtPopup({ popup, anchorX, top, below, pitchWidth, viewTop, onHint }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const hint = popup.kind === 'hint';
  const paint = hint
    ? { background: design.primary, ink: design.primaryInk, edge: null }
    : { background: design.card, ink: design.cardInk, edge: design.cardInk };
  const above = top - POINTER - size.height >= viewTop;
  const position = {
    left: Math.min(pitchWidth - size.width - 8, Math.max(8, anchorX - size.width / 2)),
    top: above ? top - POINTER - size.height : below + POINTER,
    // Hidden until measured, so it never flashes in the wrong place.
    opacity: size.width === 0 ? 0 : 1,
  };
  const pointer = (
    <Svg
      height={POINTER + 2}
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: anchorX - 10,
        top: above ? top - POINTER - 2 : below,
        opacity: position.opacity,
        transform: [{ rotate: above ? '0deg' : '180deg' }],
      }}
      viewBox="0 0 20 12"
      width={20}
    >
      <Path d="M1 0L10 10L19 0" fill={paint.background} stroke={paint.edge ?? 'none'} strokeWidth={2} />
    </Svg>
  );
  const box = [
    styles.box,
    position,
    {
      backgroundColor: paint.background,
      borderRadius: design.radius,
      borderColor: paint.edge ?? paint.background,
    },
  ];

  return (
    <>
      {hint ? (
        <Pressable
          accessibilityRole="button"
          onLayout={(event) => setSize(event.nativeEvent.layout)}
          onPress={onHint}
          style={[box, styles.hint]}
        >
          <AppText color={paint.ink} font="display" size={23}>
            Show first letter
          </AppText>
          {popup.scored ? (
            <AppText color={paint.ink} font="heavy" lineHeight={16} size={13}>
              {HINTED_NAME_POINTS} points instead of {FULL_NAME_POINTS}
            </AppText>
          ) : null}
        </Pressable>
      ) : (
        <View
          accessibilityLiveRegion="polite"
          accessible
          onLayout={(event) => setSize(event.nativeEvent.layout)}
          pointerEvents="none"
          style={[box, styles.name]}
        >
          {popup.shirtNumber === null ? null : (
            <AppText color={design.cardScore} font="display" size={29}>
              {popup.shirtNumber}
            </AppText>
          )}
          <AppText color={paint.ink} font="heavy" size={17}>
            {popup.displayName}
          </AppText>
        </View>
      )}
      {pointer}
    </>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    borderWidth: 2,
    boxShadow: '0px 6px 18px rgba(0,0,0,0.4)',
  },
  hint: { minHeight: 46, paddingHorizontal: 20, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  name: { minHeight: 42, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 9 },
});
