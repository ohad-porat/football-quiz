import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BestRunRow } from '@/components/BestRunRow';
import type { LineupRun } from '@/progress/queries';
import { listTopLineupRuns } from '@/progress/repository';
import { colors } from '@/theme/colors';

type Board =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; runs: LineupRun[] };

function emptyCopy(board: Board): string {
  if (board.status === 'loading') {
    return 'Loading personal bests…';
  }
  if (board.status === 'error') {
    return 'Could not load personal bests.';
  }
  return 'No Timed runs yet. Play a Timed match to get on the board.';
}

export default function BestsScreen() {
  const [board, setBoard] = useState<Board>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void listTopLineupRuns()
      .then((runs) => {
        if (!cancelled) {
          setBoard({ status: 'ready', runs });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBoard({ status: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.heading}>Personal bests</Text>
      <Text style={styles.subtitle}>Guess the Lineup · Timed top 10</Text>
      <FlatList
        data={board.status === 'ready' ? board.runs : []}
        keyExtractor={(run) => String(run.id)}
        style={styles.listView}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>{emptyCopy(board)}</Text>}
        renderItem={({ item, index }) => <BestRunRow rank={index + 1} run={item} />}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
  },
  heading: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: colors.muted,
  },
  listView: {
    flex: 1,
  },
  list: {
    gap: 10,
    paddingBottom: 12,
  },
  empty: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    paddingVertical: 12,
  },
  back: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  pressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
