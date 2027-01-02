import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { design } from '@/theme/design';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onFieldFocus: () => void;
  message: string | null;
  /** The last guess matched nobody, or more than one player. */
  wrong: boolean;
  bottomSpace: number;
};

export function GuessBar({
  value,
  onChangeText,
  onSubmit,
  onFieldFocus,
  message,
  wrong,
  bottomSpace,
}: Props) {
  const blank = !value.trim();

  return (
    <View style={[styles.bar, { paddingBottom: bottomSpace }]}>
      <AppText
        accessibilityLiveRegion="polite"
        color={message ? (wrong ? design.error : design.accent) : design.muted}
        font={message ? 'heavy' : 'body'}
        lineHeight={19}
        numberOfLines={1}
        size={14}
      >
        {message ?? 'Tap a shirt for a hint'}
      </AppText>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Player name"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect={false}
          keyboardAppearance="light"
          maxFontSizeMultiplier={1.2}
          onChangeText={onChangeText}
          onFocus={onFieldFocus}
          onSubmitEditing={onSubmit}
          placeholder="Name a player"
          placeholderTextColor={design.placeholder}
          returnKeyType="go"
          spellCheck={false}
          style={[
            styles.input,
            {
              backgroundColor: design.field,
              borderColor: wrong ? design.errorRing : design.field,
              borderRadius: design.radius,
              color: design.fieldInk,
              fontFamily: design.fonts.strong,
            },
          ]}
          submitBehavior="submit"
          value={value}
        />
        <Pressable
          accessibilityRole="button"
          disabled={blank}
          onPress={onSubmit}
          style={({ pressed }) => [
            styles.guess,
            { backgroundColor: design.primary, borderRadius: design.radius },
            pressed && styles.pressed,
            blank && styles.disabled,
          ]}
        >
          <AppText color={design.primaryInk} font="display" size={24}>
            Guess
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingTop: 6, gap: 5 },
  row: { height: 46, flexDirection: 'row', gap: 8 },
  input: { flex: 1, borderWidth: 3, paddingHorizontal: 11, paddingVertical: 0, fontSize: 18 },
  guess: { width: 92, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
});
