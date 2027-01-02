import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import { formatSeasonLabel } from '@/content/format';
import type { Season } from '@/content/types';
import { design } from '@/theme/design';

type Props = {
  visible: boolean;
  seasons: Season[];
  selected: number | undefined;
  onSelect: (year: number | undefined) => void;
  onClose: () => void;
};

export function SeasonSheet({ visible, seasons, selected, onSelect, onClose }: Props) {
  const options = [
    { year: undefined, label: 'All seasons' },
    ...seasons.map((season) => ({ year: season.year, label: formatSeasonLabel(season.year) })),
  ];

  return (
    <BottomSheet onClose={onClose} title="Season" visible={visible}>
      <ScrollView>
        {options.map((option) => {
          const on = option.year === selected;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => onSelect(option.year)}
              style={[
                styles.option,
                on
                  ? { backgroundColor: design.accent, borderRadius: design.radius }
                  : { borderBottomWidth: 1, borderColor: design.sheetRule },
              ]}
            >
              <AppText color={on ? design.accentInk : design.sheetInk} font="heavy" size={17}>
                {option.label}
              </AppText>
              {on ? <Icon color={design.accentInk} name="check" size={22} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 48,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
