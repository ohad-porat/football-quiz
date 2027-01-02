import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { ArtCard } from '@/components/ArtCard';
import { Icon } from '@/components/Icon';
import { useBottomSpace } from '@/components/use-bottom-space';
import { listTopLineupRuns } from '@/progress/repository';
import { HERO_ART, LINEUP_ART } from '@/theme/art';
import { design } from '@/theme/design';

/** The drawings leave this much room for the status bar. */
const ART_TOP = 54;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const bottom = useBottomSpace();
  const { width } = useWindowDimensions();
  const [best, setBest] = useState<number | null>(null);
  const scale = width / 390;

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void listTopLineupRuns()
        .then((runs) => {
          if (!cancelled) {
            setBest(runs[0]?.score ?? null);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <View style={[styles.screen, { backgroundColor: design.background }]}>
      <View pointerEvents="none" style={[styles.hero, { top: Math.min(0, insets.top - ART_TOP) }]}>
        <SvgXml height={500 * scale} width={width} xml={HERO_ART} />
      </View>
      <AppText
        accessibilityRole="header"
        allowFontScaling={false}
        font="title"
        lineHeight={47 * scale}
        size={45 * scale}
        style={{
          marginTop: insets.top + 8,
          marginHorizontal: 20 * scale,
          width: 280 * scale,
        }}
      >
        The Great Football Quiz
      </AppText>
      <View style={[styles.actions, { bottom: bottom + 6 }]}>
        <ArtCard
          art={LINEUP_ART}
          artHeight={212}
          label="Guess the Lineup"
          onPress={() => router.push('/lineup/mode')}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/bests')}
          style={({ pressed }) => [
            styles.best,
            pressed && styles.pressed,
          ]}
        >
          <AppText color={design.secondaryInk} font="heavy" size={18}>
            {best === null ? 'Personal bests' : 'Personal best'}
          </AppText>
          <View style={styles.bestScore}>
            {best === null ? null : (
              <AppText color={design.accent} font="display" size={27}>
                {best}
              </AppText>
            )}
            <Icon color={design.secondaryInk} name="forward" size={20} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { position: 'absolute', left: 0 },
  actions: { position: 'absolute', left: 20, right: 20, gap: 16 },
  best: {
    minHeight: 54,
    borderRadius: design.radius + 2,
    backgroundColor: design.secondary,
    paddingLeft: 18,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bestScore: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.8 },
});
