import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { GiveUpDialog } from '@/components/GiveUpDialog';
import { GuessBar } from '@/components/GuessBar';
import { MatchHeader } from '@/components/MatchHeader';
import { minPitchHeight, PitchView } from '@/components/PitchView';
import { ResultPanel } from '@/components/ResultPanel';
import { ScreenHeader } from '@/components/ScreenHeader';
import type { Popup } from '@/components/ShirtPopup';
import { useBottomSpace } from '@/components/use-bottom-space';
import { parseGameMode } from '@/lineup/game-mode';
import { fullPitchPoints } from '@/lineup/pitch-layout';
import { scrollTargetFor } from '@/lineup/scroll-to-slot';
import { useMatchRound } from '@/lineup/use-match-round';
import { design } from '@/theme/design';

function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardWillShow', () => setShown(true)),
      Keyboard.addListener('keyboardDidShow', () => setShown(true)),
      Keyboard.addListener('keyboardWillHide', () => setShown(false)),
      Keyboard.addListener('keyboardDidHide', () => setShown(false)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return shown;
}

export default function MatchScreen() {
  const db = useSQLiteContext();
  const bottom = useBottomSpace();
  const keyboardShown = useKeyboardShown();
  const { matchId, mode: modeParam, from } = useLocalSearchParams<{
    matchId: string;
    mode?: string;
    from?: string;
  }>();
  const mode = parseGameMode(modeParam);
  const backLabel = from === 'bests' ? 'Back to personal bests' : 'Back to matches';
  const parsedId = Number(Array.isArray(matchId) ? matchId[0] : matchId);
  const round = useMatchRound(db, Number.isInteger(parsedId) ? parsedId : null, mode);
  const { match, lineups, placed, liveRound, roundOver, closeChip } = round;
  const [latestId, setLatestId] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });
  // The tallest the area has been, which is with no keyboard. The pitch keeps
  // that size and scrolls when the keyboard covers part of it.
  const [fullHeight, setFullHeight] = useState(0);
  const [viewTop, setViewTop] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);

  function confirmGiveUp() {
    if (liveRound) {
      closeChip();
      Keyboard.dismiss();
      setAsking(true);
    }
  }

  usePreventRemove(liveRound, confirmGiveUp);

  if (!mode) {
    return <Redirect href="/lineup/mode" />;
  }

  if (match === undefined) {
    return (
      <View style={[styles.screen, { backgroundColor: design.background }]}>
        <ActivityIndicator color={design.accent} style={styles.fill} />
      </View>
    );
  }

  if (!match || !lineups || !placed) {
    return (
      <View style={[styles.screen, { backgroundColor: design.background }]}>
        <ScreenHeader title="Guess the Lineup" />
        {round.failed ? (
          <EmptyState
            action="Try again"
            art="ball"
            onAction={round.retry}
            text="Something went wrong opening the quiz content."
            title="Couldn’t load the match"
          />
        ) : (
          <EmptyState
            action={backLabel}
            art="ball"
            onAction={() => router.back()}
            text={match ? 'This match has no lineups yet.' : 'It may have been removed.'}
            title={match ? 'Lineups unavailable' : 'Match not found'}
          />
        )}
      </View>
    );
  }

  const pitchHeight = Math.max(fullHeight, minPitchHeight(placed));
  const popup: Popup | null = !round.chip
    ? null
    : round.chip.kind === 'hint'
      ? { kind: 'hint', scored: mode === 'timed' }
      : round.openPlayer
        ? { kind: 'inspect', ...round.openPlayer }
        : null;

  function handleSubmit() {
    if (!placed || !round.input.trim()) {
      return;
    }
    const playerId = round.submit();
    setLatestId(playerId);
    if (playerId === null) {
      return;
    }
    const point = fullPitchPoints(placed).find((entry) => entry.slot.playerId === playerId);
    const y = point
      ? scrollTargetFor({
          slotY: point.y,
          pitchTop: 0,
          pitchHeight,
          scrollY: scrollY.current,
          viewHeight: area.height,
          contentHeight: pitchHeight,
        })
      : null;
    if (y !== null) {
      scrollRef.current?.scrollTo({ y, animated: true });
    }
  }

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { backgroundColor: design.background }]}
    >
      <MatchHeader
        backLabel={backLabel}
        clock={round.clock}
        foundIds={round.foundIds}
        match={match}
        onBack={() => router.back()}
        onGiveUp={confirmGiveUp}
        roundOver={roundOver}
        score={round.score}
        total={round.total}
      />
      <View
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          const nextFull = Math.max(fullHeight, height);
          setArea({ width, height });
          setFullHeight(nextFull);
          // Growing back can leave the scroll past the end.
          const end = Math.max(0, Math.max(nextFull, minPitchHeight(placed)) - height);
          if (scrollY.current > end) {
            scrollRef.current?.scrollTo({ y: end, animated: false });
          }
        }}
        style={styles.pitchArea}
      >
        {area.width > 0 ? (
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            onScroll={(event) => {
              scrollY.current = event.nativeEvent.contentOffset.y;
            }}
            ref={scrollRef}
            scrollEnabled={pitchHeight > area.height}
            scrollEventThrottle={16}
          >
            <PitchView
              foundIds={round.foundIds}
              height={pitchHeight}
              hintedIds={round.hintedIds}
              latestId={latestId}
              lineups={lineups}
              onHint={round.takeHint}
              onPitchPress={closeChip}
              onSlotPress={(playerId) => {
                setViewTop(scrollY.current);
                round.pressSlot(playerId);
              }}
              openId={round.openId}
              placed={placed}
              popup={popup}
              roundOver={roundOver}
              viewTop={viewTop}
              width={area.width}
            />
          </ScrollView>
        ) : null}
      </View>
      {roundOver ? (
        <ResultPanel
          backLabel={backLabel}
          bonus={round.bonus}
          bottomSpace={bottom}
          found={round.foundIds.size}
          headline={round.message ?? round.finishLabel ?? ''}
          hints={round.hintedIds.size}
          onBack={() => router.back()}
          score={round.score}
          total={round.total}
        />
      ) : (
        <GuessBar
          bottomSpace={keyboardShown ? 8 : bottom}
          message={round.message}
          onChangeText={round.setInput}
          onFieldFocus={closeChip}
          onSubmit={handleSubmit}
          value={round.input}
          wrong={round.message !== null && latestId === null}
        />
      )}
      <GiveUpDialog
        onGiveUp={() => {
          setAsking(false);
          round.giveUp();
        }}
        onKeepPlaying={() => setAsking(false)}
        visible={asking && liveRound}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  pitchArea: { flex: 1, overflow: 'hidden' },
});
