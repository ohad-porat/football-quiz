import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { design } from '@/theme/design';

type Props = {
  art: string;
  label: string;
  note?: string;
  onPress: () => void;
  /** Fixed art height, or omit to fill the space. */
  artHeight?: number;
};

/** A big picture button: drawing on top, name below. */
export function ArtCard({ art, label, note, onPress, artHeight }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        artHeight === undefined && styles.fill,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.inner, artHeight === undefined && styles.fill]}>
        <View
          style={[
            styles.art,
            artHeight === undefined ? styles.fill : { height: artHeight },
          ]}
        >
          <SvgXml
            height={artHeight ?? '82%'}
            preserveAspectRatio={artHeight === undefined ? 'xMidYMid meet' : 'xMidYMid slice'}
            width="100%"
            xml={art}
          />
        </View>
        <View style={[styles.label, note !== undefined && styles.tall]}>
          <AppText color={design.primaryInk} font="display" size={note === undefined ? 33 : 35}>
            {label}
          </AppText>
          {note === undefined ? null : (
            <AppText color={design.primaryInk} font="heavy" size={16}>
              {note}
            </AppText>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  inner: { overflow: 'hidden', borderRadius: 14 },
  art: { alignItems: 'center', justifyContent: 'center', backgroundColor: design.panel },
  label: { backgroundColor: design.primary, minHeight: 66, alignItems: 'center', justifyContent: 'center' },
  tall: { minHeight: 92 },
  pressed: { opacity: 0.85 },
});
