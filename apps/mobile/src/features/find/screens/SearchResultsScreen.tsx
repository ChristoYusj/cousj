// M23, the search results (05 M23, S0-58, S0-63 … S0-66, S0-94; the S6-Results board): the content of the
// results sheet, without the map. With results: the heading "3 drivers going to CST Mar Roukoz" (or
// "leaving"), then each result as the TripCard in its outlined box, in the order the server ranked them
// (detour, then time fit): never re-sorted here, and no ranking line (H2). A card opens the trip (M26) with
// its trip id; its driver row is a second target that opens the person card (M35) with the driver's id and
// the trip's. With no result: the EmptyState line naming the asked window and the campus ("No driver matches
// yet for 07:30 – 08:30 to CST Mar Roukoz."), read with "between". A failed search: the ErrorState with the
// mapped message and Try again. While it runs, the loading rows (Skeleton). Post my request (M24) is in the bar in
// every state once B32 gives it; until then the bar is not drawn. Fed by props; the
// times are the read model's instants, formatted by lib/time.ts and TripCard.
// Not built here, waiting (decisions log, Sat 28 Nov 2026): the map, the three-height sheet and its peek
// (B27's sheet); the "Might be tight for the driver's promise" chip (a TripCard slot); the bar's icon; X7's "Alert me about new matches" (off). The empty tile holds
// the find glyph: the board's car-off glyph has no icon name.
import { tokens } from '@cousj/design-tokens';
import type { ReactNode } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatTime, formatTimeRange } from '../../../lib/time';
import { useAppTheme } from '../../../theme/theme';
import {
  ActionBar,
  AppText,
  EmptyState,
  ErrorState,
  Skeleton,
  TripCard,
  type TripDirection,
} from '../../../ui';

/** One ranked row of `search-trips` (05 M23 Reads), as the screen reads it. */
export interface SearchResult {
  tripId: string;
  /** The driver's full name and `verified` (a boolean only, S0-35); search_trips sends no driver id. */
  driver: { name: string; verified: boolean };
  seatsLeft: number;
  /** To a campus the pickup ETA and the promise; from a campus the departure. */
  times:
    | { direction: 'to_campus'; pickupEtaAt: Date; latestArrivalAt: Date }
    | { direction: 'from_campus'; departsAt: Date };
}

export type SearchResultsState =
  | { status: 'loading' }
  | { status: 'ready'; results: readonly SearchResult[] }
  | {
      status: 'error';
      /** The mapped message (05 §4.4), already translated. */
      message: string;
      retrying?: boolean;
    };

export interface SearchResultsScreenProps {
  /** The searched campus, from the campuses table. */
  campus: { shortName: string; code: string };
  direction: TripDirection;
  /** The asked window the server searched (± 30 min around the time). */
  timeWindow: { from: Date; to: Date };
  state: SearchResultsState;
  /** Opens the trip (M26) in prospect mode. */
  onOpenTrip: (tripId: string) => void;
  /** Opens the person card (M35) of the trip's driver, by the trip (no driver id before a request). */
  onOpenDriver: (tripId: string) => void;
  /** Opens Post my request (M24, B32); without it the bar is not drawn. */
  onPostRequest?: () => void;
  onRetry: () => void;
  /** Get help under the error: opens the help screen (M67). */
  onHelp: () => void;
}

export function SearchResultsScreen({
  campus,
  direction,
  timeWindow,
  state,
  onOpenTrip,
  onOpenDriver,
  onPostRequest,
  onRetry,
  onHelp,
}: SearchResultsScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const toCampus = direction === 'to_campus';
  // Shown as lib/time.ts's one range (never broken after the dash), read as "between … and …".
  const shown = {
    range: formatTimeRange(timeWindow.from, timeWindow.to),
    campus: campus.shortName,
  };
  const between = {
    from: formatTime(timeWindow.from),
    to: formatTime(timeWindow.to),
    campus: campus.shortName,
  };

  let body: ReactNode;
  if (state.status === 'loading') {
    body = (
      <Skeleton
        screen={
          toCampus ? t('find.results.loading.to', shown) : t('find.results.loading.from', shown)
        }
        rows={3}
        testID="results.loading"
      />
    );
  } else if (state.status === 'error') {
    body = (
      <ErrorState
        text={state.message}
        onRetry={onRetry}
        onHelp={onHelp}
        retrying={state.retrying}
      />
    );
  } else if (state.results.length === 0) {
    body = (
      <EmptyState
        icon="action.find"
        text={toCampus ? t('find.results.empty.to', shown) : t('find.results.empty.from', shown)}
        textA11y={
          toCampus
            ? t('find.results.empty.to.a11y', between)
            : t('find.results.empty.from.a11y', between)
        }
        testID="results.empty"
      />
    );
  }

  const container = {
    flexGrow: 1,
    padding: tokens.layout.gutter,
    gap: theme.space['3'],
  };
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
      {state.status === 'ready' && state.results.length > 0 ? (
        // 05 §16: a FlatList keyed by the trip id; the heading is its header.
        <FlatList
          data={state.results}
          keyExtractor={(result) => result.tripId}
          contentContainerStyle={container}
          ListHeaderComponent={
            <AppText
              role="sectionTitle"
              accessibilityRole="header"
              style={{ color: theme.colors.onSurface }}
            >
              {toCampus
                ? t('find.results.title.to', {
                    count: state.results.length,
                    campus: campus.shortName,
                  })
                : t('find.results.title.from', {
                    count: state.results.length,
                    campus: campus.shortName,
                  })}
            </AppText>
          }
          renderItem={({ item: result, index }) => (
            <TripCard
              campus={campus}
              driver={result.driver}
              seatsLeft={result.seatsLeft}
              {...result.times}
              onPress={() => onOpenTrip(result.tripId)}
              onDriverPress={() => onOpenDriver(result.tripId)}
              testID={`results.row.${index}`}
            />
          )}
          testID="results.list"
        />
      ) : (
        <ScrollView contentContainerStyle={container}>{body}</ScrollView>
      )}
      {onPostRequest === undefined ? null : (
        <ActionBar
          primary={{ label: t('find.results.postRequest'), onPress: onPostRequest }}
          testID="results.action"
        />
      )}
    </View>
  );
}
