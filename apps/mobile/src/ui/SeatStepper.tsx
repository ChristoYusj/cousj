// SeatStepper (07 §5.2; 05 §4.6's Stepper): − value + for the seats a driver offers, 1 to 4. For the screen
// reader it is one adjustable control, named by its label, with increment and decrement actions and its
// value read as "2 seats"; − and + are 48 dp AppIconButtons for touch, − disabled at 1 and + at 4.
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIconButton } from './AppIconButton';
import { AppText } from './AppText';

export const SEATS_MIN = 1;
export const SEATS_MAX = 4;

export interface SeatStepperProps {
  label: string;
  value: number;
  onChange: (seats: number) => void;
  testID?: string;
}

export function SeatStepper({ label, value, onChange, testID = 'seat-stepper' }: SeatStepperProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const step = (by: number) => {
    const next = value + by;
    if (next >= SEATS_MIN && next <= SEATS_MAX) onChange(next);
  };
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{
        min: SEATS_MIN,
        max: SEATS_MAX,
        now: value,
        text: t('common.seats.value', { count: value }),
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') step(1);
        if (event.nativeEvent.actionName === 'decrement') step(-1);
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['2'] }}
    >
      <AppIconButton
        icon="stepper.decrease"
        color="primary"
        outlined
        accessibilityLabel={t('common.seats.decrease.a11y')}
        disabled={value <= SEATS_MIN}
        onPress={() => step(-1)}
        testID={`${testID}-decrease`}
      />
      <AppText
        role="body"
        style={{ minWidth: theme.space['7'], textAlign: 'center', color: theme.colors.onSurface }}
      >
        {String(value)}
      </AppText>
      <AppIconButton
        icon="stepper.increase"
        color="primary"
        outlined
        accessibilityLabel={t('common.seats.increase.a11y')}
        disabled={value >= SEATS_MAX}
        onPress={() => step(1)}
        testID={`${testID}-increase`}
      />
    </View>
  );
}
