import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MatchRow } from '@/components/MatchRow';
import { formatSeasonLabel } from '@/content/format';
import { hasActiveFilter, pickRandomMatch } from '@/content/random';
import { randomPoolCaption } from '@/content/random-caption';
import { countMatches, listMatches, listSeasons } from '@/content/repository';
import type { MatchSummary, Season } from '@/content/types';
import { parseGameMode } from '@/lineup/game-mode';
import { colors } from '@/theme/colors';

export default function LineupPickerScreen() {
  const db = useSQLiteContext();
  const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
  const mode = parseGameMode(modeParam);
  const [teamQuery, setTeamQuery] = useState('');
  const [seasonYear, setSeasonYear] = useState<number | undefined>(undefined);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [importedCount, setImportedCount] = useState(0);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const [poolLoaded, setPoolLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      teamQuery,
      seasonYear,
    }),
    [teamQuery, seasonYear],
  );

  useEffect(() => {
    let cancelled = false;

    void Promise.all([listSeasons(db), countMatches(db)])
      .then(([nextSeasons, nextCount]) => {
        if (!cancelled) {
          setSeasons(nextSeasons);
          setImportedCount(nextCount);
          setPoolLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not open quiz content.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db]);

  useEffect(() => {
    let cancelled = false;

    void listMatches(db, filters)
      .then((rows) => {
        if (!cancelled) {
          setMatches(rows);
          setMatchesLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not open quiz content.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, filters]);

  const ready = matchesLoaded && poolLoaded;
  const caption = ready
    ? randomPoolCaption({
        hasFilter: hasActiveFilter(filters),
        filteredCount: matches.length,
        importedCount,
      })
    : 'Loading matches…';

  async function openRandom() {
    if (!mode) {
      return;
    }

    try {
      const filtered = await listMatches(db, filters);
      const allImported = await listMatches(db);
      const picked = pickRandomMatch(filtered, allImported);
      if (!picked) {
        return;
      }

      router.push({
        pathname: '/lineup/[matchId]',
        params: { matchId: String(picked.id), mode },
      });
    } catch {
      setError('Could not open quiz content.');
    }
  }

  if (!mode) {
    return <Redirect href="/lineup/mode" />;
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.error}>{error}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.heading}>Pick a match</Text>

      <TextInput
        value={teamQuery}
        onChangeText={setTeamQuery}
        placeholder="Search team"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />

      <View style={styles.seasons}>
        <Pressable
          onPress={() => setSeasonYear(undefined)}
          style={[styles.chip, seasonYear === undefined && styles.chipActive]}
        >
          <Text style={styles.chipLabel}>All</Text>
        </Pressable>
        {seasons.map((season) => (
          <Pressable
            key={season.year}
            onPress={() => setSeasonYear(season.year)}
            style={[styles.chip, seasonYear === season.year && styles.chipActive]}
          >
            <Text style={styles.chipLabel}>{formatSeasonLabel(season.year)}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={!ready}
        onPress={() => {
          void openRandom();
        }}
        style={({ pressed }) => [styles.random, pressed && styles.randomPressed]}
      >
        <Text style={styles.randomLabel}>Random</Text>
      </Pressable>
      <Text style={styles.caption}>{caption}</Text>

      <FlatList
        data={matches}
        keyExtractor={(item) => String(item.id)}
        style={styles.listView}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>
            {matchesLoaded ? 'No matches found.' : 'Loading matches…'}
          </Text>
        }
        renderItem={({ item }) => (
          <MatchRow
            match={item}
            onPress={() =>
              router.push({
                pathname: '/lineup/[matchId]',
                params: { matchId: String(item.id), mode },
              })
            }
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  heading: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.24)',
    color: colors.cream,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  seasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: 'rgba(242, 240, 228, 0.24)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    borderColor: colors.accent,
  },
  chipLabel: {
    fontFamily: 'DMSans_500Medium',
    color: colors.cream,
  },
  random: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  randomPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  randomLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
  caption: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  listView: {
    flex: 1,
  },
  list: {
    gap: 10,
    paddingBottom: 24,
  },
  empty: {
    fontFamily: 'DMSans_400Regular',
    color: colors.muted,
    paddingVertical: 12,
  },
  error: {
    fontFamily: 'DMSans_400Regular',
    color: colors.cream,
    padding: 20,
  },
});
