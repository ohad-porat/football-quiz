import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMatchDate } from '@/content/format';
import type { MatchSummary } from '@/content/types';
import { colors } from '@/theme/colors';

type MatchRowProps = {
  match: MatchSummary;
  onPress: () => void;
};

export function MatchRow({ match, onPress }: MatchRowProps) {
  const score =
    match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.teams}>
        <Text style={styles.title}>
          {match.homeClubName} vs {match.awayClubName}
        </Text>
        <Text style={styles.meta}>{formatMatchDate(match.kickoffUtc)}</Text>
      </View>
      {score ? <Text style={styles.score}>{score}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  teams: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
  meta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  score: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.accent,
  },
});
