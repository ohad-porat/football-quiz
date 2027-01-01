import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PitchBackground } from '@/components/PitchBackground';
import { Shirt } from '@/components/Shirt';
import { ShirtPopup, type Popup } from '@/components/ShirtPopup';
import type { MatchLineups } from '@/content/types';
import { hintLetter } from '@/lineup/hint-session';
import { markerPaintForSlot } from '@/lineup/kit-paint';
import { pitchLabelsForMatch } from '@/lineup/pitch-label';
import { fullPitchPoints, rowCount, type PitchPoint } from '@/lineup/pitch-layout';
import type { PlacedMatch } from '@/lineup/types';
import { design } from '@/theme/design';

type Props = {
  width: number;
  height: number;
  /** Top of the visible part when the pitch is scrolled. */
  viewTop: number;
  lineups: MatchLineups;
  placed: PlacedMatch;
  roundOver: boolean;
  foundIds: ReadonlySet<number>;
  hintedIds: ReadonlySet<number>;
  openId: number | null;
  latestId: number | null;
  popup: Popup | null;
  onSlotPress: (playerId: number) => void;
  onPitchPress: () => void;
  onHint: () => void;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function mostRows(placed: PlacedMatch): number {
  return Math.max(rowCount(placed.home), rowCount(placed.away));
}

/** The least height that keeps rows from overlapping. */
export function minPitchHeight(placed: PlacedMatch): number {
  return mostRows(placed) * 2 * 30;
}

export function PitchView({
  width,
  height,
  viewTop,
  lineups,
  placed,
  roundOver,
  foundIds,
  hintedIds,
  openId,
  latestId,
  popup,
  onSlotPress,
  onPitchPress,
  onHint,
}: Props) {
  const labels = pitchLabelsForMatch([...placed.away, ...placed.home]);
  const points = fullPitchPoints(placed);
  const band = height / 2 / mostRows(placed);
  const labelHeight = band >= 44 ? 15 : 12;
  const size = clamp(band - labelHeight - 4, 14, 36);
  const slotHeight = size + labelHeight;

  function box(point: PitchPoint) {
    const centerX = point.x * width;
    const slotWidth = width * Math.min(0.24, point.gap);
    return {
      centerX,
      slotWidth,
      left: centerX - slotWidth / 2,
      top: point.y * height - slotHeight / 2,
    };
  }

  const openPoint = points.find((point) => point.slot.playerId === openId);
  const openBox = openPoint ? box(openPoint) : null;

  return (
    <Pressable accessible={false} onPress={onPitchPress} style={{ width, height }}>
      <PitchBackground height={height} width={width} />
      {points.map((point) => {
        const { slot } = point;
        const team = lineups[point.side];
        const paint = markerPaintForSlot(slot.row, team.kits);
        const found = foundIds.has(slot.playerId);
        const hint = hintedIds.has(slot.playerId) ? hintLetter(slot.pitchName) : null;
        const latest = !roundOver && slot.playerId === latestId && found;
        const asking = popup?.kind === 'hint' && slot.playerId === openId;
        const { left, top, slotWidth } = box(point);
        const named = found || roundOver;
        const text = named ? (labels.get(slot.playerId) ?? slot.pitchName) : hint;
        const textColor = latest
          ? design.accentInk
          : found
            ? design.ink
            : roundOver
              ? design.missed
              : design.hint;

        return (
          <Pressable
            key={slot.playerId}
            accessibilityLabel={
              found
                ? `${slot.displayName}, ${team.clubName}, found`
                : roundOver
                  ? `${slot.displayName}, ${team.clubName}, missed`
                  : `Hidden ${team.clubName} player${hint ? `, starts with ${hint}` : ''}`
            }
            accessibilityRole="button"
            onPress={() => onSlotPress(slot.playerId)}
            style={[styles.slot, { left, top, width: slotWidth, height: slotHeight }]}
          >
            <View>
              {asking ? <View style={[styles.ring, { borderRadius: size }]} /> : null}
              <Shirt
                border={paint.border}
                fill={paint.fill}
                opacity={found ? 1 : 0.52}
                size={size}
              />
            </View>
            {text ? (
              <View style={[styles.label, latest && styles.latest]}>
                <AppText
                  adjustsFontSizeToFit
                  align="center"
                  allowFontScaling={false}
                  color={textColor}
                  font={named ? 'strong' : 'heavy'}
                  lineHeight={labelHeight}
                  minimumFontScale={0.7}
                  numberOfLines={1}
                  size={labelHeight === 15 ? 13 : 11}
                >
                  {text}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {popup && openBox ? (
        <ShirtPopup
          anchorX={openBox.centerX}
          below={openBox.top + slotHeight + 4}
          onHint={onHint}
          pitchWidth={width}
          popup={popup}
          top={openBox.top - 6}
          viewTop={viewTop}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', alignItems: 'center' },
  ring: {
    position: 'absolute',
    top: -5,
    right: -5,
    bottom: -5,
    left: -5,
    borderWidth: 3,
    borderColor: design.accent,
  },
  label: { maxWidth: '100%', borderRadius: 3, paddingHorizontal: 2 },
  latest: { backgroundColor: design.accent },
});
