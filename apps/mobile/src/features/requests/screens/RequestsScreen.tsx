// M13, the Requests tab (05 M13 as amended by S0-69, S0-87, S0-99, S0-107, S0-109; the S8-Requests boards):
// one list, no segments, with the sections To answer, Sent and History (7 days) in that order. A pure screen:
// the caller reads `list_ride_requests` and passes the rows, and runs each action. The tab's large title and
// the bell are the tab shell's. States (05 §4.1): skeleton rows on a first load, the error form with Try
// again, and when all three sections are empty the one EmptyState with Find a ride; otherwise an empty To
// answer says "Nothing to answer." and an empty Sent "You haven't sent any requests." with Find a ride.
// History has no empty line in 05, so an empty History shows nothing.
import { tokens } from '@cousj/design-tokens';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { AppButton, AppText, EmptyState, ErrorState, Skeleton } from '../../../ui';
import { HistoryCard } from '../components/HistoryCard';
import { SentCard } from '../components/SentCard';
import { ToAnswerCard } from '../components/ToAnswerCard';
import type { RequestsState } from '../types';

export interface RequestsScreenProps {
  state: RequestsState;
  /** Opens the request or invite (M29). */
  onOpen: (id: string) => void;
  /** Withdraws a request I sent (`withdraw_ride_request`). */
  onWithdraw: (id: string) => void;
  /** Removes my ride request (`cancel_passenger_request`), after the caller's confirmation (S0-99). */
  onRemoveRideRequest: (id: string) => void;
  /** Find a ride (→ M22 "Where to?"). */
  onFindRide: () => void;
  onRetry: () => void;
  /** The Sent item whose action is running: its button is busy and disabled. */
  busyId?: string;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useAppTheme();
  return (
    <View style={{ gap: tokens.layout.cardGap }}>
      <AppText role="sectionTitle" style={{ color: theme.colors.onSurface }}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

export function RequestsScreen(props: RequestsScreenProps) {
  const { state, onOpen, onWithdraw, onRemoveRideRequest, onFindRide, onRetry, busyId } = props;
  const theme = useAppTheme();
  const { t } = useTranslation();
  const page = {
    flexGrow: 1,
    padding: tokens.layout.gutter,
    gap: tokens.layout.sectionGap,
    backgroundColor: theme.colors.background,
  };
  const findRide = { label: t('common.findRide'), onPress: onFindRide };

  if (state.status === 'loading') {
    return (
      <View style={page}>
        <Skeleton screen={t('requests.title')} rows={3} />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={page}>
        <ErrorState
          text={t('requests.error.loadFailed')}
          onRetry={onRetry}
          retrying={state.retrying}
        />
      </View>
    );
  }
  const { toAnswer, sent, history } = state;
  if (toAnswer.length === 0 && sent.length === 0 && history.length === 0) {
    return (
      <View style={[page, { justifyContent: 'center' }]}>
        <EmptyState icon="tab.requests" text={t('requests.empty')} primary={findRide} />
      </View>
    );
  }
  const emptyLine = (text: string) => (
    <AppText role="body" style={{ color: theme.colors.onSurfaceVariant }}>
      {text}
    </AppText>
  );

  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={page}>
      <Section title={t('requests.section.toAnswer')}>
        {toAnswer.length === 0
          ? emptyLine(t('requests.empty.toAnswer'))
          : toAnswer.map((item) => (
              <ToAnswerCard key={item.id} item={item} onOpen={() => onOpen(item.id)} />
            ))}
      </Section>
      <Section title={t('requests.section.sent')}>
        {sent.length === 0 ? (
          <>
            {emptyLine(t('requests.empty.sent'))}
            <View style={{ alignSelf: 'flex-start' }}>
              <AppButton variant="tertiary" {...findRide} />
            </View>
          </>
        ) : (
          sent.map((item) => (
            <SentCard
              key={item.id}
              item={item}
              busy={item.id === busyId}
              onAction={() =>
                item.kind === 'rideRequest' ? onRemoveRideRequest(item.id) : onWithdraw(item.id)
              }
            />
          ))
        )}
      </Section>
      {history.length === 0 ? null : (
        <Section title={t('requests.section.history')}>
          {history.map((item) => (
            <HistoryCard key={item.id} item={item} />
          ))}
        </Section>
      )}
    </ScrollView>
  );
}
