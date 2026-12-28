import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GuessBar } from '@/components/GuessBar';
import { PitchView } from '@/components/PitchView';
import { formatMatchDate, formatSeasonLabel } from '@/content/format';
import { parseGameMode } from '@/lineup/game-mode';
import { scrollTargetFor } from '@/lineup/scroll-to-slot';
import { useMatchRound } from '@/lineup/use-match-round';
import { colors } from '@/theme/colors';

export default function MatchScreen() {
  const db = useSQLiteContext();
  const { matchId, mode: modeParam } = useLocalSearchParams<{
    matchId: string;
    mode?: string;
  }>();
  const mode = parseGameMode(modeParam);
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const round = useMatchRound(db, Number.isInteger(parsedId) ? parsedId : null, mode);
  const { match, lineups, placed, liveRound, roundOver, closeChip } = round;
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Measurements for scrolling to a found player. A ref, so scrolling causes no re-renders.
  const layout = useRef({
    scrollY: 0,
    viewHeight: 0,
    contentHeight: 0,
    blockTop: 0,
    pitchTop: 0,
    pitchHeight: 0,
  });

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  function scrollToPlayer(playerId: number) {
    const slot = placed
      ? [...placed.home, ...placed.away].find((entry) => entry.playerId === playerId)
      : undefined;
    if (!slot) {
      return;
    }

    const { blockTop, pitchTop, ...view } = layout.current;
    const y = scrollTargetFor({ ...view, slotY: slot.y, pitchTop: blockTop + pitchTop });
    if (y !== null) {
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }

  function confirmGiveUp() {
    if (!liveRound) {
      return;
    }
    closeChip();
    Alert.alert('Give up and reveal the lineups?', undefined, [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'Give up', style: 'destructive', onPress: round.giveUp },
    ]);
  }

  function handleSubmit() {
    const scrollToId = round.submit();
    if (scrollToId !== null) {
      scrollToPlayer(scrollToId);
    }
  }

  usePreventRemove(liveRound, () => {
    confirmGiveUp();
  });

  if (!mode) {
    return <Redirect href="/lineup/mode" />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Inside the safe area, so the bar rests on the keyboard without a second bottom inset. */}
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={(_, height) => {
            layout.current.contentHeight = height;
          }}
          onLayout={(event) => {
            layout.current.viewHeight = event.nativeEvent.layout.height;
          }}
          onScroll={(event) => {
            layout.current.scrollY = event.nativeEvent.contentOffset.y;
          }}
          ref={scrollRef}
          scrollEventThrottle={16}
          style={styles.screen}
        >
          {match === undefined ? (
            <Text style={styles.meta}>Loading match…</Text>
          ) : match === null ? (
            <Text style={styles.title}>Match not found.</Text>
          ) : (
            <Pressable
              accessible={false}
              onLayout={(event) => {
                layout.current.blockTop = event.nativeEvent.layout.y;
              }}
              onPress={closeChip}
              style={styles.block}
            >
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
                  <View
                    onLayout={(event) => {
                      layout.current.pitchTop = event.nativeEvent.layout.y;
                      layout.current.pitchHeight = event.nativeEvent.layout.height;
                    }}
                  >
                    <PitchView
                      home={placed.home}
                      away={placed.away}
                      homeKits={lineups.home.kits}
                      awayKits={lineups.away.kits}
                      roundOver={roundOver}
                      foundIds={round.foundIds}
                      hintedIds={round.hintedIds}
                      openId={round.openId}
                      chip={round.chip}
                      onSlotPress={round.pressSlot}
                      onPitchPress={closeChip}
                      onHint={round.takeHint}
                    />
                  </View>
                  <Text style={styles.sideLabel}>
                    {lineups.home.clubName} · {lineups.home.formation ?? 'unknown formation'}
                  </Text>
                  {!roundOver ? (
                    <Text style={styles.hintCaption}>Tap a shirt, then Hint</Text>
                  ) : null}
                  {!roundOver ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={confirmGiveUp}
                      style={({ pressed }) => [styles.reveal, pressed && styles.backPressed]}
                    >
                      <Text style={styles.backLabel}>Give up</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : (
                <Text style={styles.meta}>Lineups unavailable.</Text>
              )}
            </Pressable>
          )}

          {!liveRound ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                closeChip();
                router.back();
              }}
              style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
            >
              <Text style={styles.backLabel}>Back to matches</Text>
            </Pressable>
          ) : null}
        </ScrollView>
        {lineups && placed ? (
          <GuessBar
            clock={round.clock}
            ended={roundOver}
            finishLabel={round.finishLabel}
            found={round.foundIds.size}
            gaveUp={round.gaveUp}
            message={round.message}
            onChangeText={round.setInput}
            onFieldFocus={closeChip}
            onSubmit={handleSubmit}
            score={round.score}
            total={round.total}
            value={round.input}
          />
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  screen: {
    flex: 1,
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
  hintCaption: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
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
