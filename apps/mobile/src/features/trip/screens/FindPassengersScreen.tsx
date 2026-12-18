// M28 Find passengers, the driver's sheet over the map (05 M28 as amended by S0-104, §4.9; 08 V-9; B32 part
// M28-P3): a full map with the driver's route and each matching passenger's AREA (never the exact point), the
// three-height sheet under it, and the bar. Peek: "{{n}} passengers match" and the best match's row; half: the
// other rows; full: the rows with their notes. A tap on a row or on a badge selects it (the first by default; a
// selection that is gone after a read falls back to the first). The areas given to the map are one memoized
// array. Fed by props, calls no server, and reads no coordinate aloud or into a log.
// Read only: the Invite button of 05 M28 (and "Invited" after a tap, the late-risk sheet) is part P4's, so the
// bar holds only « Back to my trip » (no dead control, 05 M12); that is also the empty state's action (07 §5.11).
// The rows show the cheap estimate only: the amber "min after your promise" pill comes from the invite quote at
// Invite time (decided 18 Dec, docs/notes/b32-m28-pins-read.md).
import type { DriverTrip } from '@cousj/api-client';
import { tokens } from '@cousj/design-tokens';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { driverTripMap, TripRouteMap } from '../../../map';
import { useAppTheme } from '../../../theme/theme';
import { ActionBar, AppIconButton, AppText, EmptyState, ErrorState } from '../../../ui';
import { AppBottomSheet, type SheetIndex } from '../../../ui/AppBottomSheet';
import { pinAreas, selectedPinId } from '../find-passengers';
import type { PassengerPinsQuery } from '../usePassengerPins';
import { PassengerPinRow } from './PassengerPinRow';

const REF = 'M28';

export interface FindPassengersScreenProps {
  trip: DriverTrip;
  /** The pin read: ready, still loading, or failed (not_found is the route's). */
  query: Exclude<PassengerPinsQuery, { status: 'notFound' }>;
  /** Try again after a failed read: it reads once more (the call is rate-limited). */
  onRetry: () => void;
  onBack: () => void;
  /** Opens Help from a failed read (07 §5.9). */
  onHelp: () => void;
}

export function FindPassengersScreen({
  trip,
  query,
  onRetry,
  onBack,
  onHelp,
}: FindPassengersScreenProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [sheetHeight, setSheetHeight] = useState(0);
  const [full, setFull] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const edge = tokens.layout.gutter;
  const map = useMemo(() => driverTripMap(trip), [trip]);
  const pins = useMemo(() => (query.status === 'ready' ? query.pins : []), [query]);
  const selected = selectedPinId(pins, chosen);
  const areas = useMemo(() => pinAreas(pins, selected), [pins, selected]);
  const failure = query.status === 'error' ? errorText(query.error, REF) : null;

  const row = (index: number) => {
    const pin = pins[index];
    return pin === undefined ? null : (
      <PassengerPinRow
        key={pin.id}
        testID={`find-passengers.row.${pin.id}`}
        pin={pin}
        selected={pin.id === selected}
        showNote={full}
        onSelect={() => setChosen(pin.id)}
      />
    );
  };

  const peek = (
    <View
      style={{ paddingHorizontal: edge, paddingBottom: theme.space['3'], gap: theme.space['2'] }}
    >
      {query.status === 'loading' ? (
        <AppText role="body">{t('trip.passengers.loading')}</AppText>
      ) : null}
      {failure === null || query.status !== 'error' ? null : (
        <ErrorState
          text={t(failure.key, failure.params)}
          onRetry={onRetry}
          onHelp={onHelp}
          retrying={query.retrying}
          testID="find-passengers.error"
        />
      )}
      {query.status === 'ready' && pins.length === 0 ? (
        <EmptyState
          icon="pin.other"
          text={t('trip.passengers.empty')}
          testID="find-passengers.empty"
        />
      ) : null}
      {pins.length > 0 ? (
        <>
          <AppText role="cardTitle">{t('trip.passengers.summary', { count: pins.length })}</AppText>
          {row(0)}
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.surface }}>
      {map === null ? null : (
        <TripRouteMap
          data={map}
          sheetHeight={sheetHeight}
          requestAreas={areas}
          onSelectArea={setChosen}
        />
      )}
      <View
        style={{
          position: 'absolute',
          top: insets.top + theme.space['2'],
          start: edge,
          borderRadius: theme.radius.full,
          backgroundColor: theme.colors.surface,
        }}
      >
        <AppIconButton
          icon="back"
          accessibilityLabel={t('common.back.a11y')}
          onPress={onBack}
          color="onSurface"
          outlined
        />
      </View>
      <AppBottomSheet
        testID="find-passengers.sheet"
        onIndexChange={(index: SheetIndex, height) => {
          setSheetHeight(height);
          setFull(index === 2);
        }}
        peek={peek}
        bar={
          <ActionBar
            testID="find-passengers.action"
            primary={{ label: t('trip.passengers.back'), onPress: onBack }}
          />
        }
      >
        <View style={{ paddingHorizontal: edge, gap: theme.space['1'] }}>
          {pins.slice(1).map((_pin, index) => row(index + 1))}
        </View>
      </AppBottomSheet>
    </View>
  );
}
