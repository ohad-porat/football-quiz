import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PitchView } from '@/components/PitchView';
import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { getMatch, getMatchLineups } from '@/content/repository';
import type { MatchLineups, MatchSummary } from '@/content/types';
import { placeMatchLineups } from '@/lineup/place';
import type { PlacedMatch } from '@/lineup/types';
import { colors } from '@/theme/colors';

type LoadedMatch = {
  id: number;
  match: MatchSummary | null;
  lineups: MatchLineups | null;
  placed: PlacedMatch | null;
};

export default function MatchScreen() {
  const db = useSQLiteContext();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const validId = Number.isInteger(parsedId) ? parsedId : null;
  const [loaded, setLoaded] = useState<LoadedMatch | null>(null);
  const [revealedForId, setRevealedForId] = useState<number | null>(null);
  const revealed = validId !== null && revealedForId === validId;

  useEffect(() => {
    if (validId === null) {
      return;
    }

    let cancelled = false;
    void Promise.all([getMatch(db, validId), getMatchLineups(db, validId)])
      .then(([match, lineups]) => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match,
            lineups,
            placed: lineups ? placeMatchLineups(lineups) : null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({
            id: validId,
            match: null,
            lineups: null,
            placed: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, validId]);

  const current = validId === null ? null : loaded?.id === validId ? loaded : undefined;
  const match = current === undefined ? undefined : current === null ? null : current.match;
  const lineups = current && current !== null ? current.lineups : null;
  const placed = current && current !== null ? current.placed : null;

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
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
            {lineups && placed ? (
              <>
                <Text style={styles.sideLabel}>
                  {lineups.away.clubName} · {lineups.away.formation ?? 'unknown formation'}
                </Text>
                <PitchView
                  home={placed.home}
                  away={placed.away}
                  homeKits={lineups.home.kits}
                  awayKits={lineups.away.kits}
                  revealed={revealed}
                />
                <Text style={styles.sideLabel}>
                  {lineups.home.clubName} · {lineups.home.formation ?? 'unknown formation'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setRevealedForId((currentId) =>
                      currentId === validId ? null : validId,
                    )
                  }
                  style={({ pressed }) => [styles.reveal, pressed && styles.backPressed]}
                >
                  <Text style={styles.backLabel}>
                    {revealed ? 'Hide names' : 'Reveal names'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <Text style={styles.meta}>Lineups unavailable.</Text>
            )}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
        >
          <Text style={styles.backLabel}>Back to matches</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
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
  sideLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 14,
    color: colors.cream,
    textAlign: 'center',
  },
  reveal: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 12,
    alignItems: 'center',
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
