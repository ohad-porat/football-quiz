import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Keyboard,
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
import { getMatch, getMatchLineups } from '@/content/repository';
import type { MatchLineups, MatchSummary } from '@/content/types';
import { parseGameMode } from '@/lineup/game-mode';
import { isComplete, submitGuess } from '@/lineup/guess-session';
import {
  applyHint,
  canHint,
  chipKind,
  dismissChip,
  foundInspectMessage,
  tapPitchSlot,
} from '@/lineup/hint-session';
import { buildLineupRun, placeLine } from '@/lineup/personal-bests';
import { placeMatchLineups } from '@/lineup/place';
import {
  finishCopy,
  roundHasEnded,
  roundIsComplete,
  type RoundEnd,
} from '@/lineup/round-end';
import { formatElapsed, nowMs, roundScore } from '@/lineup/score';
import { scrollTargetFor } from '@/lineup/scroll-to-slot';
import type { PlacedMatch } from '@/lineup/types';
import { openProgressDatabase } from '@/progress/database';
import { saveLineupRun } from '@/progress/repository';
import { colors } from '@/theme/colors';

type LoadedMatch = {
  id: number;
  match: MatchSummary | null;
  lineups: MatchLineups | null;
  placed: PlacedMatch | null;
};

type Guessing = {
  id: number | null;
  foundIds: ReadonlySet<number>;
  input: string;
  message: string | null;
};

const NOTHING_GUESSED = { foundIds: new Set<number>(), input: '', message: null };

export default function MatchScreen() {
  const db = useSQLiteContext();
  const { matchId, mode: modeParam } = useLocalSearchParams<{
    matchId: string;
    mode?: string;
  }>();
  const mode = parseGameMode(modeParam);
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const validId = Number.isInteger(parsedId) ? parsedId : null;
  const [loaded, setLoaded] = useState<LoadedMatch | null>(null);
  const [guessing, setGuessing] = useState<Guessing | null>(null);
  const session = guessing?.id === validId ? guessing : { id: validId, ...NOTHING_GUESSED };
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => nowMs());
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const roundKey = `${validId ?? 'none'}:${mode ?? ''}`;
  const [clockKey, setClockKey] = useState(roundKey);
  const [hintedIds, setHintedIds] = useState<ReadonlySet<number>>(new Set());
  const [openId, setOpenId] = useState<number | null>(null);
  const [hintKey, setHintKey] = useState(roundKey);
  const [roundEnd, setRoundEnd] = useState<RoundEnd>('playing');
  const [endKey, setEndKey] = useState(roundKey);
  const [bestPlace, setBestPlace] = useState<{ endedAt: number; place: number | null } | null>(
    null,
  );
  const scrollRef = useRef<ScrollViewInstance>(null);
  const roundEndRef = useRef(roundEnd);
  const endRoundLatest = useRef<(next: Exclude<RoundEnd, 'playing'>) => void>(() => {});
  // Measurements for scrolling to a found player. A ref, so scrolling causes no re-renders.
  const layout = useRef({
    scrollY: 0,
    viewHeight: 0,
    contentHeight: 0,
    blockTop: 0,
    pitchTop: 0,
    pitchHeight: 0,
  });

  useEffect(() => {
    if (validId === null) {
      return;
    }

    let cancelled = false;
    void Promise.all([getMatch(db, validId), getMatchLineups(db, validId)])
      .then(([match, lineups]) => {
        if (!cancelled) {
          const placedLineups = lineups ? placeMatchLineups(lineups) : null;
          setLoaded({
            id: validId,
            match,
            lineups,
            placed: placedLineups,
          });
          if (placedLineups) {
            const stamp = nowMs();
            setStartedAt(stamp);
            setNow(stamp);
            setEndedAt(null);
            setRoundEnd('playing');
          }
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

  if (clockKey !== roundKey) {
    setClockKey(roundKey);
    setStartedAt(null);
    setEndedAt(null);
  }

  if (hintKey !== roundKey) {
    setHintKey(roundKey);
    setHintedIds(new Set());
    setOpenId(null);
  }

  if (endKey !== roundKey) {
    setEndKey(roundKey);
    setRoundEnd('playing');
  }

  const current = validId === null ? null : loaded?.id === validId ? loaded : undefined;
  const match = current === undefined ? undefined : current === null ? null : current.match;
  const lineups = current && current !== null ? current.lineups : null;
  const placed = current && current !== null ? current.placed : null;

  const score =
    match && match.homeGoals !== null && match.awayGoals !== null
      ? `${match.homeGoals}–${match.awayGoals}`
      : null;

  const players = lineups ? [...lineups.home.players, ...lineups.away.players] : [];
  const clockReady = clockKey === roundKey;
  const liveStartedAt = clockReady ? startedAt : null;
  const liveEndedAt = clockReady ? endedAt : null;
  const roundOver = roundHasEnded(roundEnd);
  const completed = roundIsComplete(roundEnd);
  const gaveUp = roundEnd === 'gave-up';
  const liveRound = Boolean(lineups && placed) && !roundOver;

  useEffect(() => {
    roundEndRef.current = roundEnd;
  }, [roundEnd]);

  useEffect(() => {
    if (mode === 'timed' && placed) {
      // Ready before a background end. A failure is retried on save.
      void openProgressDatabase().catch(() => {});
    }
  }, [mode, placed]);

  useEffect(() => {
    if (liveStartedAt === null || liveEndedAt !== null) {
      return;
    }
    const timer = setInterval(() => setNow(nowMs()), 250);
    return () => clearInterval(timer);
  }, [liveStartedAt, liveEndedAt]);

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

  function closeChip() {
    setOpenId(dismissChip());
  }

  function endRound(
    next: Exclude<RoundEnd, 'playing'>,
    foundIds: ReadonlySet<number> = session.foundIds,
  ) {
    if (roundHasEnded(roundEndRef.current)) {
      return;
    }
    Keyboard.dismiss();
    const stamp = nowMs();
    setEndedAt(stamp);
    setNow(stamp);
    setOpenId(null);
    setGuessing((current) => {
      const base = current?.id === validId ? current : { id: validId, ...NOTHING_GUESSED };
      return { ...base, message: null };
    });
    roundEndRef.current = next;
    setRoundEnd(next);

    if (mode && match && liveStartedAt !== null) {
      const run = buildLineupRun({
        mode,
        match,
        foundIds,
        hintedIds,
        end: next,
        startedAt: liveStartedAt,
        endedAt: stamp,
      });
      if (run) {
        void saveLineupRun(run)
          .then((place) => setBestPlace({ endedAt: stamp, place }))
          .catch(() => {});
      }
    }
  }

  useEffect(() => {
    endRoundLatest.current = endRound;
  });

  function confirmGiveUp() {
    if (!liveRound) {
      return;
    }
    closeChip();
    Alert.alert('Give up and reveal the lineups?', undefined, [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'Give up', style: 'destructive', onPress: () => endRound('gave-up') },
    ]);
  }

  function handleSubmit() {
    if (roundOver) {
      return;
    }
    closeChip();
    const outcome = submitGuess(session.input, players, session.foundIds);
    if (!outcome) {
      return;
    }

    setGuessing({
      id: validId,
      foundIds: outcome.foundIds,
      input: outcome.input,
      message: outcome.message,
    });
    if (openId !== null && outcome.foundIds.has(openId)) {
      setOpenId(null);
    }
    if (isComplete(outcome.foundIds, players)) {
      endRound('complete', outcome.foundIds);
    }
    if (outcome.scrollToId !== null) {
      scrollToPlayer(outcome.scrollToId);
    }
  }

  useEffect(() => {
    if (!liveRound) {
      return;
    }
    if (AppState.currentState === 'background') {
      endRoundLatest.current('gave-up');
    }
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        endRoundLatest.current('gave-up');
      }
    });
    return () => sub.remove();
  }, [liveRound]);

  usePreventRemove(liveRound, () => {
    confirmGiveUp();
  });

  const elapsedMs =
    liveStartedAt === null ? 0 : (liveEndedAt ?? now) - liveStartedAt;
  const roundScoreValue = mode
    ? roundScore({
        mode,
        found: [...session.foundIds].map((playerId) => ({
          hinted: hintedIds.has(playerId),
        })),
        completed,
        elapsedMs,
      })
    : 0;
  const clock = mode === 'timed' ? formatElapsed(elapsedMs) : null;
  const finishPlace =
    roundOver && bestPlace !== null && bestPlace.endedAt === liveEndedAt
      ? placeLine(bestPlace.place)
      : null;
  const openPlayer =
    openId === null ? undefined : players.find((entry) => entry.playerId === openId);
  const openKind =
    openId === null ? null : chipKind(openId, session.foundIds, hintedIds, roundOver);
  const chip =
    openPlayer && openKind
      ? {
          kind: openKind,
          label:
            openKind === 'hint'
              ? 'Hint'
              : foundInspectMessage({
                  displayName: openPlayer.displayName,
                  shirtNumber: openPlayer.shirtNumber,
                }),
        }
      : null;

  function handleSlotPress(playerId: number) {
    const result = tapPitchSlot({
      playerId,
      foundIds: session.foundIds,
      hintedIds,
      openId,
      roundOver,
    });
    setOpenId(result.openId);
  }

  function handleHint() {
    if (roundOver || !canHint(openId, session.foundIds, hintedIds, roundOver)) {
      return;
    }
    const next = applyHint(openId, hintedIds);
    setHintedIds(next.hintedIds);
    setOpenId(next.openId);
  }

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
                      foundIds={session.foundIds}
                      hintedIds={hintedIds}
                      openId={openId}
                      chip={chip}
                      onSlotPress={handleSlotPress}
                      onPitchPress={closeChip}
                      onHint={handleHint}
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
            clock={clock}
            ended={roundOver}
            finishLabel={finishCopy(roundEnd)}
            found={session.foundIds.size}
            gaveUp={gaveUp}
            message={roundOver ? finishPlace : session.message}
            onChangeText={(input) => setGuessing({ ...session, input })}
            onFieldFocus={closeChip}
            onSubmit={() => {
              closeChip();
              handleSubmit();
            }}
            score={mode === 'timed' ? roundScoreValue : null}
            total={players.length}
            value={session.input}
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
