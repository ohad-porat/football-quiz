import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { AppText } from '@/components/AppText';
import { design } from '@/theme/design';

type Props = {
  headline: string;
  found: number;
  total: number;
  /** Null in Unlimited. */
  score: number | null;
  bonus: number;
  hints: number;
  bottomSpace: number;
  onBack: () => void;
  backLabel: string;
};

export function ResultPanel({
  headline,
  found,
  total,
  score,
  bonus,
  hints,
  bottomSpace,
  onBack,
  backLabel,
}: Props) {
  const missed = total - found;

  return (
    <View style={[styles.panel, { paddingBottom: bottomSpace + 4 }]}>
      <AppText accessibilityLiveRegion="polite" accessibilityRole="header" font="display" size={40}>
        {headline}
      </AppText>
      <View style={styles.facts}>
        <AppText color={design.muted} font="strong" size={16}>
          {missed > 0 ? (
            <>
              {found} found,{' '}
              <AppText color={design.missed} font="strong" size={16}>
                {missed} missed
              </AppText>
            </>
          ) : score !== null && bonus > 0 ? (
            `Names ${score - bonus} + time bonus ${bonus}`
          ) : (
            `${found} found`
          )}
        </AppText>
        <AppText color={design.muted} font="strong" size={16}>
          {hints === 0 ? 'No hints' : hints === 1 ? '1 hint' : `${hints} hints`}
        </AppText>
      </View>
      <AppButton label={backLabel} onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: 16, paddingTop: 10 },
  facts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2, marginBottom: 18 },
});
