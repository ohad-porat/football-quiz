import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { GameMode } from '@/lineup/game-mode';
import { colors } from '@/theme/colors';

function openMode(mode: GameMode) {
  router.push({
    pathname: '/lineup',
    params: { mode },
  });
}

export default function ModePickScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.heading}>Choose a mode</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => openMode('timed')}
        style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
      >
        <Text style={styles.choiceLabel}>Timed</Text>
        <Text style={styles.choiceHint}>Clock runs. Finish for a time bonus.</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => openMode('unlimited')}
        style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
      >
        <Text style={styles.choiceLabel}>Unlimited</Text>
        <Text style={styles.choiceHint}>No clock. Name the lineups at your pace.</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
      >
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 16,
  },
  heading: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 40,
    color: colors.cream,
  },
  choice: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  pressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  choiceLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 18,
    color: colors.cream,
  },
  choiceHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  back: {
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 14,
    alignItems: 'center',
  },
  backLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
});
