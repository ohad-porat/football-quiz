import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { BestRunRow } from '@/components/BestRunRow';
import { EmptyState } from '@/components/EmptyState';
import { RunSheet } from '@/components/RunSheet';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useBottomSpace } from '@/components/use-bottom-space';
import { listRunGames } from '@/content/repository';
import type { RunGame } from '@/content/types';
import type { LineupRun } from '@/progress/queries';
import { listTopLineupRuns } from '@/progress/repository';
import { design } from '@/theme/design';

type Board =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; runs: LineupRun[]; games: ReadonlyMap<number, RunGame> };

export default function BestsScreen() {
  const db = useSQLiteContext();
  const bottom = useBottomSpace();
  const [board, setBoard] = useState<Board>({ status: 'loading' });
  // Kept while the sheet slides away, so it does not empty on the way out.
  const [picked, setPicked] = useState<{ run: LineupRun; rank: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    void listTopLineupRuns()
      .then(async (runs) => {
        // The runs still show without their game details.
        const games = await listRunGames(
          db,
          runs.map((run) => run.matchApiFootballId),
        ).catch(() => new Map<number, RunGame>());
        if (!cancelled) {
          setBoard({ status: 'ready', runs, games });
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
  }, [db]);

  // Runs again when coming back from playing a match again.
  useFocusEffect(load);

  return (
    <View style={[styles.screen, { backgroundColor: design.background }]}>
      <ScreenHeader title="Personal bests" />
      {board.status === 'loading' ? (
        <ActivityIndicator color={design.accent} style={styles.loading} />
      ) : board.status === 'error' ? (
        <EmptyState
          action="Try again"
          art="ball"
          onAction={() => {
            setBoard({ status: 'loading' });
            load();
          }}
          text="Something went wrong opening your scores."
          title="Couldn’t load your scores"
        />
      ) : board.runs.length === 0 ? (
        <EmptyState
          action="Play a Timed round"
          art="watch"
          onAction={() => router.push({ pathname: '/lineup', params: { mode: 'timed' } })}
          text="Finish a Timed round to get on the board."
          title="No scores yet"
        />
      ) : (
        <FlatList
          contentContainerStyle={[
            styles.list,
            { paddingTop: 2, paddingBottom: bottom + 8 },
          ]}
          data={board.runs}
          keyExtractor={(run) => String(run.id)}
          renderItem={({ item, index }) => (
            <BestRunRow
              game={board.games.get(item.matchApiFootballId)}
              onPress={() => {
                setPicked({ run: item, rank: index + 1 });
                setSheetOpen(true);
              }}
              rank={index + 1}
              run={item}
            />
          )}
        />
      )}
      {picked && board.status === 'ready' ? (
        <RunSheet
          game={board.games.get(picked.run.matchApiFootballId)}
          onClose={() => setSheetOpen(false)}
          onPlayAgain={(matchId) => {
            setSheetOpen(false);
            router.push({
              pathname: '/lineup/[matchId]',
              params: { matchId: String(matchId), mode: 'timed', from: 'bests' },
            });
          }}
          rank={picked.rank}
          run={picked.run}
          visible={sheetOpen}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1 },
  list: { paddingHorizontal: 16, gap: 8 },
});
