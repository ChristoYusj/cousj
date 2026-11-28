// M19, the seats step (05 M19, S0-102; the S7-Seats board): the top bar ("2 of 3"), the Seats row with the
// SeatStepper (1 to 4, 3 by default) and Next. The car (B57), the cost share (B71) and instant booking (B90)
// rows come with their steps, so for now the page holds the seats row alone. The row's 36 dp icon disc is
// not drawn: the tokens have no 36 dp mark size (as CampusPicker's rows, B30). The word "Seats" is the
// stepper's name, so the screen reader hears it once, from the stepper.
import { tokens } from '@cousj/design-tokens';
import type { Dispatch } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { ActionBar, AppText, SeatStepper } from '../../../ui';
import { hiddenFromAccessibility } from '../../../ui/state';
import { PublishTopBar } from '../components/PublishTopBar';
import type { PublishForm, PublishFormAction } from '../form';

export interface PublishSeatsScreenProps {
  form: PublishForm;
  dispatch: Dispatch<PublishFormAction>;
  onBack: () => void;
  onNext: () => void;
}

export function PublishSeatsScreen({ form, dispatch, onBack, onNext }: PublishSeatsScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const label = t('publish.seats.label');
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      <PublishTopBar step={2} onBack={onBack} />
      <View style={{ flex: 1, paddingHorizontal: tokens.layout.gutter }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: tokens.layout.listRowOneLine,
            gap: theme.space['3'],
          }}
        >
          <AppText
            role="body"
            {...hiddenFromAccessibility}
            style={{ flex: 1, color: theme.colors.onSurface }}
          >
            {label}
          </AppText>
          <SeatStepper
            label={label}
            value={form.seats}
            onChange={(seats) => dispatch({ type: 'seats', seats })}
            testID="publish-seats"
          />
        </View>
      </View>
      <ActionBar
        primary={{ label: t('common.next'), onPress: onNext }}
        testID="publish-seats-action"
      />
    </View>
  );
}
