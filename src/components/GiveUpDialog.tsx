import { Modal, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { AppText } from '@/components/AppText';
import { design } from '@/theme/design';

type Props = {
  visible: boolean;
  onKeepPlaying: () => void;
  onGiveUp: () => void;
};

export function GiveUpDialog({ visible, onKeepPlaying, onGiveUp }: Props) {

  return (
    <Modal animationType="fade" onRequestClose={onKeepPlaying} transparent visible={visible}>
      <View style={styles.scrim}>
        <View
          accessibilityViewIsModal
          style={styles.dialog}
        >
          <AppText
            accessibilityRole="header"
            align="center"
            color={design.sheetInk}
            font="display"
            size={34}
            style={styles.title}
          >
            {'Give up and reveal\nthe lineups?'}
          </AppText>
          <AppButton label="Keep playing" onPress={onKeepPlaying} />
          <AppButton kind="danger" label="Give up" onPress={onGiveUp} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(0,0,0,0.62)',
  },
  dialog: { borderRadius: 18, backgroundColor: design.sheet, padding: 22, paddingTop: 24, gap: 12 },
  title: { marginBottom: 8 },
});
