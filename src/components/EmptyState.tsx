import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppButton } from '@/components/AppButton';
import { AppText } from '@/components/AppText';
import { useBottomSpace } from '@/components/use-bottom-space';
import { FLAT_BALL_ART, WATCH_ART } from '@/theme/art';
import { design } from '@/theme/design';

type Props = {
  art: 'watch' | 'ball';
  title: string;
  text: string;
  action: string;
  onAction: () => void;
};

export function EmptyState({ art, title, text, action, onAction }: Props) {
  const bottom = useBottomSpace();

  return (
    <View style={[styles.wrap, { paddingBottom: bottom + 40 }]}>
      <View style={styles.panel}>
        <SvgXml
          height={art === 'watch' ? 160 : 130}
          width="100%"
          xml={art === 'watch' ? WATCH_ART : FLAT_BALL_ART}
        />
      </View>
      <AppText accessibilityRole="header" align="center" font="display" size={34} style={styles.title}>
        {title}
      </AppText>
      <AppText align="center" color={design.muted} size={17} style={styles.text}>
        {text}
      </AppText>
      <AppButton label={action} onPress={onAction} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  panel: {
    width: 240,
    height: 206,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: design.panel,
  },
  title: { marginTop: 20 },
  text: { marginTop: 4, marginBottom: 24, maxWidth: 290 },
  action: { alignSelf: 'stretch' },
});
