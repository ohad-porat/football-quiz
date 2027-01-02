import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { MatchRow } from '@/components/MatchRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SeasonSheet } from '@/components/SeasonSheet';
import { useBottomSpace } from '@/components/use-bottom-space';
import { formatSeasonLabel } from '@/content/format';
import { pickRandomMatch } from '@/content/random';
import { listMatches, listMatchLooks, listSeasons } from '@/content/repository';
import type { MatchLook, MatchSummary, Season } from '@/content/types';
import { parseGameMode } from '@/lineup/game-mode';
import { design } from '@/theme/design';

export default function LineupPickerScreen() {
  const db = useSQLiteContext();
  const bottom = useBottomSpace();
  const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
  const mode = parseGameMode(modeParam);
  const [teamQuery, setTeamQuery] = useState('');
  const [seasonYear, setSeasonYear] = useState<number | undefined>(undefined);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [looks, setLooks] = useState<ReadonlyMap<number, MatchLook> | null>(null);
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [choosingSeason, setChoosingSeason] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const filters = useMemo(() => ({ teamQuery, seasonYear }), [teamQuery, seasonYear]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([listSeasons(db), listMatchLooks(db)])
      .then(([nextSeasons, nextLooks]) => {
        if (!cancelled) {
          setSeasons([...nextSeasons].reverse());
          setLooks(nextLooks);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [db, attempt]);

  useEffect(() => {
    let cancelled = false;
    void listMatches(db, filters)
      .then((rows) => {
        if (!cancelled) {
          // Newest first.
          setMatches([...rows].reverse());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [db, filters, attempt]);

  const ready = matches !== null && looks !== null;
  const canPickRandom = ready && matches.length > 0;

  function openMatch(matchId: number) {
    if (mode) {
      Keyboard.dismiss();
      router.push({
        pathname: '/lineup/[matchId]',
        params: { matchId: String(matchId), mode },
      });
    }
  }

  async function openRandom() {
    try {
      const picked = pickRandomMatch(await listMatches(db, filters));
      if (picked) {
        openMatch(picked.id);
      }
    } catch {
      setFailed(true);
    }
  }

  if (!mode) {
    return <Redirect href="/lineup/mode" />;
  }

  if (failed) {
    return (
      <View style={[styles.screen, { backgroundColor: design.background }]}>
        <ScreenHeader title="Pick a match" />
        <EmptyState
          action="Try again"
          art="ball"
          onAction={() => {
            setFailed(false);
            setAttempt((count) => count + 1);
          }}
          text="Something went wrong opening the quiz content."
          title="Couldn’t load the matches"
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: design.background }]}>
      <ScreenHeader title="Pick a match" />
      <View style={styles.controls}>
        <View style={styles.search}>
          <TextInput
            accessibilityLabel="Search team"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardAppearance="light"
            maxFontSizeMultiplier={1.2}
            onChangeText={setTeamQuery}
            placeholder="Search team"
            placeholderTextColor={design.placeholder}
            returnKeyType="search"
            style={[
              styles.input,
              {
                backgroundColor: design.field,
                borderRadius: design.radius,
                color: design.fieldInk,
                fontFamily: design.fonts.strong,
              },
            ]}
            value={teamQuery}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canPickRandom }}
            disabled={!canPickRandom}
            onPress={() => {
              void openRandom();
            }}
            style={({ pressed }) => [
              styles.random,
              { backgroundColor: design.primary, borderRadius: design.radius },
              pressed && styles.pressed,
              !canPickRandom && styles.disabled,
            ]}
          >
            <Icon color={design.primaryInk} name="random" size={18} />
            <AppText color={design.primaryInk} font="heavy" size={16}>
              Random
            </AppText>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Keyboard.dismiss();
            setChoosingSeason(true);
          }}
          style={({ pressed }) => [
            styles.filter,
            { backgroundColor: design.secondary, borderRadius: design.radius },
            pressed && styles.pressed,
          ]}
        >
          <AppText color={design.secondaryInk} font="heavy" size={16}>
            {seasonYear === undefined ? 'All seasons' : formatSeasonLabel(seasonYear)}
          </AppText>
          <Icon color={design.secondaryInk} name="down" size={18} />
        </Pressable>
      </View>
      {!ready ? (
        <ActivityIndicator color={design.accent} style={styles.fill} />
      ) : (
        <FlatList
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[
            styles.list,
            { paddingBottom: bottom + 8 },
          ]}
          data={matches}
          keyExtractor={(item) => String(item.id)}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.empty}>
              <AppText align="center" font="display" size={32}>
                No matches found
              </AppText>
              <AppButton
                kind="secondary"
                label={teamQuery.trim() ? 'Clear search' : 'Show all seasons'}
                onPress={() => {
                  setTeamQuery('');
                  setSeasonYear(undefined);
                }}
              />
            </View>
          }
          renderItem={({ item }) => (
            <MatchRow
              look={looks.get(item.id)}
              match={item}
              onPress={() => openMatch(item.id)}
            />
          )}
        />
      )}
      <SeasonSheet
        onClose={() => setChoosingSeason(false)}
        onSelect={(year) => {
          setSeasonYear(year);
          setChoosingSeason(false);
        }}
        seasons={seasons}
        selected={seasonYear}
        visible={choosingSeason}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  controls: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  search: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 46, paddingHorizontal: 14, fontSize: 17 },
  random: {
    height: 46,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  filter: {
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  list: { paddingHorizontal: 16, gap: 8 },
  empty: { alignItems: 'center', gap: 16, paddingTop: 90 },
});
