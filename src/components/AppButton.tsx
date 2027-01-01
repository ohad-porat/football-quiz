import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { design } from '@/theme/design';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
};

export function AppButton({ label, onPress, kind = 'primary', style }: Props) {

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: design[kind],
          borderRadius: design.radius + 2,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <AppText align="center" color={design[`${kind}Ink`]} font="display" size={27}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  pressed: { opacity: 0.8 },
});
