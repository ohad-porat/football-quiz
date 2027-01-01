import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Shirt } from '@/components/Shirt';
import { formatShortDate } from '@/content/format';
import type { MatchLook, MatchSummary } from '@/content/types';
import { design } from '@/theme/design';

type MatchRowProps = {
  match: MatchSummary;
  look: MatchLook | undefined;
  onPress: () => void;
};

export function MatchRow({ match, look, onPress }: MatchRowProps) {
  const home = {
    name: match.homeClubName,
    goals: match.homeGoals,
    primary: look?.homePrimary ?? null,
    won: (match.homeGoals ?? 0) >= (match.awayGoals ?? 0),
  };
  const away = {
    name: match.awayClubName,
    goals: match.awayGoals,
    primary: look?.awayPrimary ?? null,
    won: (match.awayGoals ?? 0) >= (match.homeGoals ?? 0),
  };
  const sides = [home, away];
  const date = formatShortDate(match.kickoffUtc);

  return (
    <Pressable
      accessibilityLabel={`${home.name} ${home.goals ?? ''}, ${away.name} ${away.goals ?? ''}, ${date}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: design.card, borderRadius: design.radius },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.teams}>
        {sides.map((side) => {
          const color = side.won ? design.cardInk : design.cardMuted;
          return (
            <View key={side.name} style={styles.side}>
              <Shirt border={design.cardInk} fill={`#${side.primary ?? 'ffffff'}`} size={23} />
              <AppText color={color} font="strong" numberOfLines={1} size={17} style={styles.name}>
                {side.name}
              </AppText>
              <AppText
                align="center"
                color={color}
                font="display"
                lineHeight={28}
                size={27}
                style={styles.goals}
              >
                {side.goals ?? ''}
              </AppText>
            </View>
          );
        })}
      </View>
      <View style={[styles.when, { borderColor: design.cardRule }]}>
        {look ? (
          <AppText color={design.cardInk} font="strong" numberOfLines={1} size={14}>
            {look.competitionName}
          </AppText>
        ) : null}
        <AppText color={design.cardMuted} size={14}>
          {date}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 78, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.8 },
  teams: { flex: 1 },
  side: { height: 28, flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1 },
  goals: { width: 20 },
  when: { width: 112, borderLeftWidth: 1, paddingLeft: 12 },
});
