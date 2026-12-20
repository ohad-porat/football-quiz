import { StatusBar } from 'expo-status-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { countMatches } from '@/content/repository';
import { colors } from '@/theme/colors';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [countError, setCountError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void countMatches(db)
      .then((count) => {
        if (!cancelled) {
          setMatchCount(count);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCountError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [db]);

  const readout = countError
    ? 'Could not read quiz content.'
    : matchCount === null
      ? 'Loading matches…'
      : `${matchCount} matches loaded`;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.backdrop} />
      <View style={styles.content}>
        <Text style={styles.brand}>The Great Football Quiz</Text>
        <Text style={styles.tagline}>
          Name the lineups. Know the game. Offline and ready when you are.
        </Text>

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => {
            // Guess the Lineup picker arrives in M2.2
          }}
        >
          <Text style={styles.ctaLabel}>Guess the Lineup</Text>
          <Text style={styles.ctaHint}>Coming in the next milestones</Text>
        </Pressable>

        <Text style={styles.readout}>{readout}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.pitchDeep,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.pitchMid,
    opacity: 0.35,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 20,
  },
  brand: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 56,
    lineHeight: 58,
    color: colors.cream,
    letterSpacing: 1,
  },
  tagline: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 17,
    lineHeight: 26,
    color: colors.muted,
    maxWidth: 320,
  },
  cta: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  ctaPressed: {
    backgroundColor: 'rgba(232, 197, 71, 0.12)',
  },
  ctaLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 18,
    color: colors.cream,
  },
  ctaHint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: colors.muted,
  },
  readout: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: colors.muted,
  },
});
