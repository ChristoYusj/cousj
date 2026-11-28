// DateChips (07 §5.2: a row of chips, "Today", "Tomorrow", then the weekday and the date up to the 7-day
// horizon; 05 M16, S0-101: one date, no "Day" caption): one radio group of ToggleChips in a row that scrolls
// sideways, the chosen day checked. The labels are the screen's (i18n and 07 §8.4's date format).
import { ScrollView, View } from 'react-native';
import { useAppTheme } from '../theme/theme';
import { ToggleChip } from './ToggleChip';

export interface DateChipsProps {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  testID?: string;
}

export function DateChips({ options, value, onChange, testID = 'date-chips' }: DateChipsProps) {
  const theme = useAppTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} testID={testID}>
      <View
        accessibilityRole="radiogroup"
        testID={`${testID}-group`}
        style={{ flexDirection: 'row', gap: theme.space['2'] }}
      >
        {options.map((option) => (
          <ToggleChip
            key={option.value}
            kind="radio"
            label={option.label}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            testID={`${testID}.${option.value}`}
          />
        ))}
      </View>
    </ScrollView>
  );
}
