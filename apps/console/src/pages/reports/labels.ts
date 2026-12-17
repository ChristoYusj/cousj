// What the two reports pages share: the colour family of each report state (06 §8.2; the label is always text too).
import type { ReportStatus } from '@cousj/api-client';
import type { StatusTone } from '../../components/StatusBadge';

export const REPORT_STATUS_TONE: Record<ReportStatus, StatusTone> = {
  open: 'warning',
  in_review: 'info',
  escalated: 'error',
  actioned: 'success',
  dismissed: 'neutral',
};
