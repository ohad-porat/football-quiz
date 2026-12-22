import { StyleSheet, Text, View } from 'react-native';

import type { TeamLineup } from '@/content/types';
import type { PlacedSlot } from '@/lineup/types';
import { colors } from '@/theme/colors';

type Props = {
  team: TeamLineup;
  slots: PlacedSlot[];
};

export function LineupReadout({ team, slots }: Props) {
  const byPlayerId = new Map(team.players.map((player) => [player.playerId, player]));

  return (
    <View style={styles.block}>
      <Text style={styles.heading}>
        {team.clubName} · {team.formation ?? 'unknown formation'}
      </Text>
      {slots.map((slot) => {
        const player = byPlayerId.get(slot.playerId);
        return (
          <Text key={slot.playerId} style={styles.row}>
            {slot.displayName} · {player?.grid ?? 'none'} · {slot.row}:{slot.col} ·{' '}
            {slot.source}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: 4,
  },
  heading: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
    marginBottom: 4,
  },
  row: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
});
