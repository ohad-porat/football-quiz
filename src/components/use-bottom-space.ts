import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Space to leave under the last control, clear of the home bar or navigation buttons. */
export function useBottomSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === 'android' ? bottom + 10 : Math.max(bottom, 16);
}
