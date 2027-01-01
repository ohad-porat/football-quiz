import { ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { formatMatchTitle, formatPlayedDate, formatShortDate } from '@/content/format';
import type { RunGame } from '@/content/types';
import { runPoints, runResult } from '@/lineup/personal-bests';
import { formatElapsed } from '@/lineup/score';
import type { LineupRun } from '@/progress/queries';
import { design } from '@/theme/design';

type Props = {
  visible: boolean;
  rank: number;
  run: LineupRun;
  /** Missing when the match is no longer in the quiz content. */
  game: RunGame | undefined;
  onPlayAgain: (matchId: number) => void;
  onClose: () => void;
};

export function RunSheet({ visible, rank, run, game, onPlayAgain, onClose }: Props) {
  const points = runPoints(run);
  const facts = [
    { label: 'Played', value: formatPlayedDate(run.finishedAt) },
    { label: 'Result', value: runResult(run) },
    { label: 'Time', value: formatElapsed(run.durationMs) },
    { label: 'Hints', value: String(run.hintsUsed) },
    { label: 'Points for names', value: String(points.names) },
    ...(points.bonus === null
      ? []
      : [{ label: 'Time bonus', value: String(points.bonus) }]),
  ];
  const date = formatShortDate(run.kickoffUtc);

  return (
    <BottomSheet
      aside={
        <AppText
          accessibilityLabel={`Score ${run.score}`}
          color={design.cardScore}
          font="display"
          size={40}
        >
          {run.score}
        </AppText>
      }
      onClose={onClose}
      title={`#${rank}`}
      visible={visible}
    >
      <ScrollView contentContainerStyle={styles.content} style={styles.scroll}>
        <AppText accessibilityRole="header" color={design.cardMuted} font="heavy" size={15}>
          The game
        </AppText>
        <AppText color={design.sheetInk} font="heavy" size={20}>
          {formatMatchTitle({
            homeClubName: run.homeClubName,
            awayClubName: run.awayClubName,
            homeGoals: game?.homeGoals ?? null,
            awayGoals: game?.awayGoals ?? null,
          })}
        </AppText>
        <AppText color={design.cardMuted} font="strong" size={16}>
          {game ? `${game.competitionName}, ${date}` : date}
        </AppText>
        <AppText
          accessibilityRole="header"
          color={design.cardMuted}
          font="heavy"
          size={15}
          style={styles.runHeading}
        >
          Your run
        </AppText>
        {facts.map((fact) => (
          <View accessible key={fact.label} style={styles.fact}>
            <AppText color={design.cardMuted} font="strong" size={16}>
              {fact.label}
            </AppText>
            <AppText align="right" color={design.sheetInk} font="heavy" size={16} style={styles.value}>
              {fact.value}
            </AppText>
          </View>
        ))}
      </ScrollView>
      {game ? (
        <AppButton
          label="Play this match again"
          onPress={() => onPlayAgain(game.matchId)}
          style={styles.play}
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  content: { paddingHorizontal: 10 },
  runHeading: { marginTop: 18 },
  fact: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderColor: design.sheetRule,
  },
  value: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  play: { marginTop: 18, marginHorizontal: 10 },
});
