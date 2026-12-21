import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { getMatch } from '@/content/repository';
import type { MatchSummary } from '@/content/types';
import { colors } from '@/theme/colors';

export default function MatchStubScreen() {
  const db = useSQLiteContext();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const validId = Number.isInteger(parsedId) ? parsedId : null;
  const [loaded, setLoaded] = useState<{
    id: number;
    match: MatchSummary | null;
  } | null>(null);

  useEffect(() => {
    if (validId === null) {
      return;
    }

    let cancelled = false;
    void getMatch(db, validId)
      .then((row) => {
        if (!cancelled) {
          setLoaded({ id: validId, match: row });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ id: validId, match: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, validId]);

  const match: MatchSummary | null | undefined =
    validId === null ? null : loaded?.id === validId ? loaded.match : undefined;

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      {match === undefined ? (
        <Text style={styles.meta}>Loading match…</Text>
      ) : match === null ? (
        <Text style={styles.title}>Match not found.</Text>
      ) : (
        <View style={styles.block}>
          <Text style={styles.title}>
            {match.homeClubName} vs {match.awayClubName}
          </Text>
          <Text style={styles.meta}>{formatMatchDate(match.kickoffUtc)}</Text>
          <Text style={styles.meta}>{formatSeasonLabel(match.seasonYear)}</Text>
          {score ? <Text style={styles.score}>{score}</Text> : null}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
      >
        <Text style={styles.backLabel}>Back to matches</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 24,
  },
  block: {
    gap: 8,
  },
  title: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  meta: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: colors.muted,
  },
  score: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 28,
    color: colors.accent,
  },
  back: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  backPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
