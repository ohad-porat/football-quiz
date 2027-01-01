import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ArtCard } from '@/components/ArtCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useBottomSpace } from '@/components/use-bottom-space';
import type { GameMode } from '@/lineup/game-mode';
import { LOOP_ART, WATCH_ART } from '@/theme/art';
import { design } from '@/theme/design';

function openMode(mode: GameMode) {
  router.push({ pathname: '/lineup', params: { mode } });
}

export default function ModePickScreen() {
  const bottom = useBottomSpace();

  return (
    <View style={[styles.screen, { backgroundColor: design.background }]}>
      <ScreenHeader title="Choose a mode" />
      <View style={[styles.cards, { paddingBottom: bottom + 6 }]}>
        <ArtCard
          art={WATCH_ART}
          label="Timed"
          note="Against the clock, scored"
          onPress={() => openMode('timed')}
        />
        <ArtCard
          art={LOOP_ART}
          label="Unlimited"
          note="No clock, no score"
          onPress={() => openMode('unlimited')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  cards: { flex: 1, paddingHorizontal: 20, paddingTop: 4, gap: 18 },
});
