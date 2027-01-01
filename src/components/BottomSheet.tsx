import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { design } from '@/theme/design';

type Props = {
  visible: boolean;
  title: string;
  /** Sits between the title and the close button. */
  aside?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function BottomSheet({ visible, title, aside, onClose, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.scrim} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.top}>
          <AppText
            accessibilityRole="header"
            color={design.sheetInk}
            font="display"
            size={34}
            style={styles.title}
          >
            {title}
          </AppText>
          {aside}
          <Pressable
            accessibilityLabel="Close"
            accessibilityRole="button"
            onPress={onClose}
            style={styles.close}
          >
            <Icon color={design.sheetInk} name="close" />
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 320,
    maxHeight: '86%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 12,
    backgroundColor: design.sheet,
  },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, marginBottom: 8 },
  title: { flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
