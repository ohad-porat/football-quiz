import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '@/theme/colors';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  message: string | null;
  found: number;
  total: number;
  score: number | null;
  clock: string | null;
  ended: boolean;
  finishLabel: string | null;
  gaveUp: boolean;
  onFieldFocus: () => void;
};

export function GuessBar({
  value,
  onChangeText,
  onSubmit,
  message,
  found,
  total,
  score,
  clock,
  ended,
  finishLabel,
  gaveUp,
  onFieldFocus,
}: Props) {
  const blank = !value.trim();

  return (
    <View style={styles.bar}>
      <Text numberOfLines={1} style={styles.message}>
        {message}
      </Text>
      {clock || score !== null ? (
        <View style={styles.metaRow}>
          {clock ? (
            <Text
              style={[
                styles.clock,
                ended && !gaveUp && styles.clockComplete,
                ended && gaveUp && styles.clockGaveUp,
              ]}
            >
              {clock}
            </Text>
          ) : (
            <View />
          )}
          {score !== null ? <Text style={styles.liveScore}>{score}</Text> : null}
        </View>
      ) : null}
      <View style={styles.row}>
        {ended ? (
          <Text style={[styles.field, styles.complete]}>{finishLabel}</Text>
        ) : (
          <>
            <TextInput
              accessibilityLabel="Player name"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect={false}
              onChangeText={onChangeText}
              onFocus={onFieldFocus}
              onSubmitEditing={onSubmit}
              placeholder="Name a player"
              placeholderTextColor={colors.muted}
              returnKeyType="go"
              spellCheck={false}
              style={[styles.field, styles.input]}
              submitBehavior="submit"
              value={value}
            />
            <Pressable
              accessibilityRole="button"
              disabled={blank}
              onPress={onSubmit}
              style={({ pressed }) => [
                styles.guess,
                pressed && styles.guessPressed,
                blank && styles.guessDisabled,
              ]}
            >
              <Text style={styles.guessLabel}>Guess</Text>
            </Pressable>
          </>
        )}
        <Text style={styles.count}>
          {found}/{total}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: colors.pitchLight,
    backgroundColor: colors.pitchDeep,
  },
  message: {
    minHeight: 18,
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: colors.accent,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clock: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.cream,
  },
  clockComplete: {
    color: colors.accent,
  },
  clockGaveUp: {
    color: colors.danger,
  },
  liveScore: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 28,
    color: colors.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  field: {
    flex: 1,
    fontSize: 18,
    color: colors.cream,
  },
  input: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'DMSans_500Medium',
  },
  guess: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: colors.accent,
  },
  guessPressed: {
    opacity: 0.8,
  },
  guessDisabled: {
    opacity: 0.4,
  },
  guessLabel: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: colors.ink,
  },
  complete: {
    paddingVertical: 10,
    fontFamily: 'DMSans_700Bold',
  },
  count: {
    fontFamily: 'BebasNeue_400Regular',
    fontSize: 28,
    color: colors.cream,
  },
});
