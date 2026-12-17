// M62b, My reports (05 M62: `list_my_reports`, "status only: Received · Under review · Closed"): the member's
// own reports, each with its category, the date it was sent (Beirut) and one status word. Never the member
// reported, never an outcome: an open report is Received, one with a moderator (in review or escalated) is
// Under review, and a decided one (actioned or dismissed) is Closed, whatever the decision (08: the
// reporter is not told the sanction). States (05 §4.1): skeleton rows on a first load, the error form with
// Try again, one line when there is none. A pure screen fed by props; the route and the read come later.
import { tokens } from '@cousj/design-tokens';
import { tk } from '@cousj/i18n';
import { Fragment } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../../lib/time';
import { useAppTheme } from '../../../theme/theme';
import { AppText, Divider, EmptyState, ErrorState, Skeleton } from '../../../ui';
import { CATEGORY_LABEL } from '../categories';
import type { MyReportRow, ReportStatus } from '../types';

/** Five stored statuses, three words (05 M62b). */
const STATUS_LABEL = {
  open: tk('profile.reports.status.received'),
  in_review: tk('profile.reports.status.underReview'),
  escalated: tk('profile.reports.status.underReview'),
  actioned: tk('profile.reports.status.closed'),
  dismissed: tk('profile.reports.status.closed'),
} as const satisfies Record<ReportStatus, string>;

export type MyReportsState =
  | { status: 'loading' }
  | { status: 'error'; retrying?: boolean }
  | { status: 'ready'; reports: readonly MyReportRow[] };

export interface MyReportsScreenProps {
  state: MyReportsState;
  onRetry: () => void;
  /** Get help under the error: opens the help screen (M67). */
  onHelp: () => void;
}

function ReportRow({ report }: { report: MyReportRow }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const category = t(CATEGORY_LABEL[report.category]);
  const date = formatDate(new Date(report.createdAt));
  const status = t(STATUS_LABEL[report.status]);
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={t('profile.reports.row.a11y', { category, date, status })}
      testID={`report-row-${report.id}`}
      style={{
        minHeight: tokens.layout.listRowTwoLine,
        justifyContent: 'center',
        paddingVertical: theme.space['2'],
        paddingHorizontal: tokens.layout.gutter,
      }}
    >
      <AppText role="body" style={{ color: theme.colors.onSurface }}>
        {category}
      </AppText>
      <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
        {date}
      </AppText>
      <AppText role="secondary" style={{ color: theme.colors.onSurface }}>
        {status}
      </AppText>
    </View>
  );
}

export function MyReportsScreen({ state, onRetry, onHelp }: MyReportsScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const page = {
    flexGrow: 1,
    padding: tokens.layout.gutter,
    backgroundColor: theme.colors.background,
  };
  if (state.status === 'loading') {
    return (
      <View testID="my-reports" style={page}>
        <Skeleton screen={t('profile.row.reports')} rows={3} />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View testID="my-reports" style={page}>
        <ErrorState
          text={t('profile.reports.error')}
          onRetry={onRetry}
          onHelp={onHelp}
          retrying={state.retrying}
        />
      </View>
    );
  }
  if (state.reports.length === 0) {
    return (
      <View testID="my-reports" style={[page, { justifyContent: 'center' }]}>
        <EmptyState icon="report" text={t('profile.reports.empty')} testID="my-reports.empty" />
      </View>
    );
  }
  return (
    <ScrollView
      testID="my-reports"
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingVertical: theme.space['2'] }}
    >
      <View accessibilityRole="list" style={{ backgroundColor: theme.colors.surface }}>
        {state.reports.map((report, index) => (
          <Fragment key={report.id}>
            {index === 0 ? null : <Divider />}
            <ReportRow report={report} />
          </Fragment>
        ))}
      </View>
    </ScrollView>
  );
}
