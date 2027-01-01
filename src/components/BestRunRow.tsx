import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatShortDate, shortDateParts } from '@/content/format';
import type { RunGame } from '@/content/types';
import type { LineupRun } from '@/progress/queries';
import { design } from '@/theme/design';

type BestRunRowProps = {
  rank: number;
  run: LineupRun;
  /** Missing when the match is no longer in the quiz content. */
  game: RunGame | undefined;
  onPress: () => void;
};

/** The game on the left, the run's score on the right. */
export function BestRunRow({ rank, run, game, onPress }: BestRunRowProps) {
  const medal = design.medals[rank - 1];
  const homeGoals = game?.homeGoals ?? null;
  const awayGoals = game?.awayGoals ?? null;
  const sides = [
    { key: 'home', name: run.homeClubName, goals: homeGoals, won: (homeGoals ?? 0) >= (awayGoals ?? 0) },
    { key: 'away', name: run.awayClubName, goals: awayGoals, won: (awayGoals ?? 0) >= (homeGoals ?? 0) },
  ];
  const date = shortDateParts(run.kickoffUtc);

  return (
    <Pressable
      accessibilityHint="Shows the details of this run"
      accessibilityLabel={`Number ${rank}, score ${run.score}. ${sides
        .map((side) => `${side.name} ${side.goals ?? ''}`.trim())
        .join(', ')}, ${formatShortDate(run.kickoffUtc)}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.rank, medal !== undefined && { backgroundColor: medal }]}>
        <AppText color={medal ? design.medalInk : design.cardMuted} font="display" size={24}>
          {rank}
        </AppText>
      </View>
      <View style={styles.teams}>
        {sides.map((side) => {
          const color = side.won ? design.cardInk : design.cardMuted;
          return (
            <View key={side.key} style={styles.side}>
              <AppText
                adjustsFontSizeToFit
                color={color}
                font="strong"
                minimumFontScale={0.7}
                numberOfLines={1}
                size={17}
                style={styles.name}
              >
                {side.name}
              </AppText>
              {side.goals === null ? null : (
                <AppText
                  align="center"
                  color={color}
                  font="display"
                  lineHeight={26}
                  size={22}
                  style={styles.goals}
                >
                  {side.goals}
                </AppText>
              )}
            </View>
          );
        })}
      </View>
      <View style={styles.date}>
        <AppText color={design.cardMuted} font="strong" lineHeight={20} numberOfLines={1} size={14}>
          {date?.day ?? 'Date'}
        </AppText>
        <AppText color={design.cardMuted} font="strong" lineHeight={20} numberOfLines={1} size={14}>
          {date?.year ?? 'TBC'}
        </AppText>
      </View>
      <AppText
        align="right"
        color={design.cardScore}
        font="display"
        numberOfLines={1}
        size={30}
        style={styles.score}
      >
        {run.score}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: design.card,
    borderRadius: design.radius,
  },
  pressed: { opacity: 0.8 },
  rank: {
    width: 32,
    height: 32,
    marginRight: 8,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teams: { flex: 1 },
  side: { height: 26, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1 },
  goals: { minWidth: 18 },
  date: {
    minWidth: 47,
    marginLeft: 8,
    paddingLeft: 8,
    borderLeftWidth: 1,
    borderColor: design.cardRule,
  },
  // Fixed so the dates line up from row to row.
  score: { minWidth: 47, marginLeft: 8, fontVariant: ['tabular-nums'] },
});
