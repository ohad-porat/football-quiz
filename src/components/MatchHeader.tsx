import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { formatMatchTitle, formatShortDate } from '@/content/format';
import type { MatchSummary } from '@/content/types';
import { design } from '@/theme/design';

// iOS cuts off the top of the digits when the line is shorter than the font
// asks for. The extra height spills evenly out of the bar.
const CLOCK_LINE = Platform.OS === 'ios' ? 63 : 44;

type Props = {
  match: MatchSummary;
  clock: string | null;
  score: number | null;
  total: number;
  foundIds: ReadonlySet<number>;
  roundOver: boolean;
  onGiveUp: () => void;
  onBack: () => void;
  backLabel: string;
};

export function MatchHeader({
  match,
  clock,
  score,
  total,
  foundIds,
  roundOver,
  onGiveUp,
  onBack,
  backLabel,
}: Props) {
  const insets = useSafeAreaInsets();
  const count = `${foundIds.size}/${total}`;
  const countLabel = `${foundIds.size} of ${total} found`;
  const title = formatMatchTitle(match);

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: design.background }}>
      <View style={styles.top}>
        <View style={styles.edge}>
          {roundOver ? (
            <Pressable
              accessibilityLabel={backLabel}
              accessibilityRole="button"
              onPress={onBack}
              style={styles.back}
            >
              <Icon color={design.ink} name="back" />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={onGiveUp} style={styles.giveUpTarget}>
              {({ pressed }) => (
                <View style={[styles.giveUp, pressed && styles.pressed]}>
                  <AppText color={design.dangerInk} font="heavy" size={17}>
                    Give up
                  </AppText>
                </View>
              )}
            </Pressable>
          )}
        </View>
        {clock === null ? null : (
          <AppText
            align="center"
            allowFontScaling={false}
            font="display"
            lineHeight={CLOCK_LINE}
            size={40}
            style={styles.clock}
          >
            {clock}
          </AppText>
        )}
        <View style={[styles.edge, styles.right]}>
          {score === null ? (
            <AppText
              accessibilityLabel={countLabel}
              font="display"
              lineHeight={46}
              size={34}
            >
              {count}
            </AppText>
          ) : (
            <View style={styles.numbers}>
              <AppText accessibilityLabel={countLabel} font="heavy" lineHeight={26} size={18}>
                {count}
              </AppText>
              <AppText
                accessibilityLabel={`Score ${score}`}
                color={design.accent}
                font="display"
                lineHeight={46}
                size={34}
              >
                {score}
              </AppText>
            </View>
          )}
        </View>
      </View>
      <View style={styles.info}>
        {/* No adjustsFontSizeToFit: Android ignores its minimum scale and can
            shrink a line with a set height until it is unreadable. A title too
            long for a narrow phone wraps instead. */}
        <AppText
          accessibilityRole="header"
          font="heavy"
          lineHeight={26}
          numberOfLines={2}
          size={17}
          style={styles.title}
        >
          {title}
        </AppText>
        <AppText color={design.muted} font="strong" lineHeight={26} size={14}>
          {formatShortDate(match.kickoffUtc)}
        </AppText>
      </View>
      <View style={styles.progress}>
        {Array.from({ length: total }, (_, index) => (
          <View
            key={index}
            style={[
              styles.segment,
              { backgroundColor: index < foundIds.size ? design.accent : design.segmentOff },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { height: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  edge: { flex: 1, alignItems: 'flex-start', justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  numbers: { flexDirection: 'row', alignItems: 'baseline', gap: 22 },
  // The height is set because the row would otherwise squash it to fit.
  clock: { height: CLOCK_LINE, fontVariant: ['tabular-nums'] },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  giveUpTarget: { height: 44, justifyContent: 'center' },
  giveUp: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: design.radius,
    backgroundColor: design.danger,
  },
  pressed: { opacity: 0.8 },
  info: {
    minHeight: 26,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: { flexShrink: 1 },
  progress: { height: 5, marginTop: 2, marginBottom: 5, marginHorizontal: 16, flexDirection: 'row', gap: 2 },
  segment: { flex: 1 },
});
