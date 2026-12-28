import { StyleSheet, Text, View } from 'react-native';

import { bestRunDetails, bestRunProgress } from '@/lineup/personal-bests';
import type { LineupRun } from '@/progress/queries';
import { colors } from '@/theme/colors';

type BestRunRowProps = {
  rank: number;
  run: LineupRun;
};

export function BestRunRow({ rank, run }: BestRunRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rank}>{rank}</Text>
      <View style={styles.body}>
        <Text style={styles.title}>
          {run.homeClubName} vs {run.awayClubName}
        </Text>
        <Text style={styles.meta}>{bestRunDetails(run)}</Text>
        <Text style={styles.meta}>{bestRunProgress(run)}</Text>
      </View>
      <Text style={styles.score}>{run.score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.18)',
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rank: {
    width: 28,
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 26,
    color: colors.cream,
    textAlign: 'center',
  },
  body: {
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
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 26,
    color: colors.accent,
  },
});
