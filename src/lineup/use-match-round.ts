import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';

import { getMatch, getMatchLineups } from '@/content/repository';
import type { MatchLineups, MatchSummary } from '@/content/types';
import type { GameMode } from '@/lineup/game-mode';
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
import { finishCopy, roundHasEnded, roundIsComplete, type RoundEnd } from '@/lineup/round-end';
import { formatElapsed, nowMs, roundScore, timeBonus } from '@/lineup/score';
import type { PlacedMatch } from '@/lineup/types';
import { openProgressDatabase } from '@/progress/database';
import { saveLineupRun } from '@/progress/repository';

type FinishedEnd = Exclude<RoundEnd, 'playing'>;

type LoadedMatch = {
  id: number;
  match: MatchSummary | null;
  lineups: MatchLineups | null;
  placed: PlacedMatch | null;
  failed: boolean;
};

type Guessing = {
  id: number | null;
  foundIds: ReadonlySet<number>;
  input: string;
  message: string | null;
};

const NOTHING_GUESSED = { foundIds: new Set<number>(), input: '', message: null };

/**
 * One round of Guess the Lineup: loads the match, then runs the clock, guesses,
 * hints, and round end, and saves the run. The screen owns layout and dialogs.
 */
export function useMatchRound(db: SQLiteDatabase, matchId: number | null, mode: GameMode | null) {
  const [loaded, setLoaded] = useState<LoadedMatch | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [guessing, setGuessing] = useState<Guessing | null>(null);
  const session = guessing?.id === matchId ? guessing : { id: matchId, ...NOTHING_GUESSED };
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => nowMs());
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [hintedIds, setHintedIds] = useState<ReadonlySet<number>>(new Set());
  const [openId, setOpenId] = useState<number | null>(null);
  const [roundEnd, setRoundEnd] = useState<RoundEnd>('playing');
  const [bestPlace, setBestPlace] = useState<{ endedAt: number; place: number | null } | null>(
    null,
  );
  const roundEndRef = useRef(roundEnd);
  const endRoundLatest = useRef<(next: FinishedEnd) => void>(() => {});

  const roundKey = `${matchId ?? 'none'}:${mode ?? ''}`;
  const [activeKey, setActiveKey] = useState(roundKey);
  if (activeKey !== roundKey) {
    setActiveKey(roundKey);
    setStartedAt(null);
    setEndedAt(null);
    setHintedIds(new Set());
    setOpenId(null);
    setRoundEnd('playing');
  }

  useEffect(() => {
    if (matchId === null) {
      return;
    }

    let cancelled = false;
    void Promise.all([getMatch(db, matchId), getMatchLineups(db, matchId)])
      .then(([match, lineups]) => {
        if (!cancelled) {
          const placed = lineups ? placeMatchLineups(lineups) : null;
          setLoaded({ id: matchId, match, lineups, placed, failed: false });
          if (placed) {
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
          setLoaded({ id: matchId, match: null, lineups: null, placed: null, failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db, matchId, attempt]);

  const current = matchId === null ? null : loaded?.id === matchId ? loaded : undefined;
  /** Undefined while loading, null when there is no such match. */
  const match = current === undefined ? undefined : (current?.match ?? null);
  const lineups = current?.lineups ?? null;
  const placed = current?.placed ?? null;
  const players = lineups ? [...lineups.home.players, ...lineups.away.players] : [];
  const roundOver = roundHasEnded(roundEnd);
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
    if (startedAt === null || endedAt !== null) {
      return;
    }
    const timer = setInterval(() => setNow(nowMs()), 250);
    return () => clearInterval(timer);
  }, [startedAt, endedAt]);

  function endRound(next: FinishedEnd, foundIds: ReadonlySet<number> = session.foundIds) {
    if (roundHasEnded(roundEndRef.current)) {
      return;
    }
    Keyboard.dismiss();
    const stamp = nowMs();
    setEndedAt(stamp);
    setNow(stamp);
    setOpenId(null);
    setGuessing((latest) => {
      const base = latest?.id === matchId ? latest : { id: matchId, ...NOTHING_GUESSED };
      return { ...base, message: null };
    });
    roundEndRef.current = next;
    setRoundEnd(next);

    if (mode && match && startedAt !== null) {
      const run = buildLineupRun({
        mode,
        match,
        foundIds,
        hintedIds,
        end: next,
        startedAt,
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

  function closeChip() {
    setOpenId(dismissChip());
  }

  /** Submits the input. Returns the player to scroll to, if any. */
  function submit(): number | null {
    if (roundOver) {
      return null;
    }
    closeChip();
    const outcome = submitGuess(session.input, players, session.foundIds);
    if (!outcome) {
      return null;
    }

    setGuessing({
      id: matchId,
      foundIds: outcome.foundIds,
      input: outcome.input,
      message: outcome.message,
    });
    if (isComplete(outcome.foundIds, players)) {
      endRound('complete', outcome.foundIds);
    }
    return outcome.scrollToId;
  }

  function pressSlot(playerId: number) {
    const result = tapPitchSlot({
      playerId,
      foundIds: session.foundIds,
      hintedIds,
      openId,
      roundOver,
    });
    setOpenId(result.openId);
  }

  function takeHint() {
    if (roundOver || !canHint(openId, session.foundIds, hintedIds, roundOver)) {
      return;
    }
    const next = applyHint(openId, hintedIds);
    setHintedIds(next.hintedIds);
    setOpenId(next.openId);
  }

  const elapsedMs = startedAt === null ? 0 : (endedAt ?? now) - startedAt;
  const timed = mode === 'timed';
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
  const finishPlace =
    roundOver && bestPlace !== null && bestPlace.endedAt === endedAt
      ? placeLine(bestPlace.place)
      : null;

  const complete = roundIsComplete(roundEnd);
  const bonus = timed && complete ? timeBonus(elapsedMs) : 0;

  return {
    match,
    /** True when loading threw, as opposed to no such match. */
    failed: current?.failed ?? false,
    retry: () => {
      setLoaded(null);
      setAttempt((count) => count + 1);
    },
    openPlayer: openPlayer
      ? { displayName: openPlayer.displayName, shirtNumber: openPlayer.shirtNumber }
      : null,
    bonus,
    lineups,
    placed,
    total: players.length,
    foundIds: session.foundIds,
    hintedIds,
    openId,
    chip,
    input: session.input,
    message: roundOver ? finishPlace : session.message,
    /** Null in Unlimited, which shows neither clock nor score. */
    clock: timed ? formatElapsed(elapsedMs) : null,
    score: timed
      ? roundScore({
          mode,
          found: [...session.foundIds].map((playerId) => ({ hinted: hintedIds.has(playerId) })),
          completed: complete,
          elapsedMs,
        })
      : null,
    liveRound,
    roundOver,
    gaveUp: roundEnd === 'gave-up',
    finishLabel: finishCopy(roundEnd),
    setInput: (input: string) => setGuessing({ ...session, input }),
    submit,
    giveUp: () => endRound('gave-up'),
    pressSlot,
    takeHint,
    closeChip,
  };
}
