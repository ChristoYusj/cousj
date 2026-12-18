// The member of the sanctions page: the account (name, state, end of a suspension), the ladder hint, and the step to
// consider with what it would do (admin_preview_sanction: nothing is written). Applying the step and lifting it are the
// next part's. Account states and steps the server may add later read as a generic label, never as the raw value.
import {
  adminGetMember,
  adminPreviewSanction,
  SANCTION_ACTIONS,
  type SanctionAction,
} from '@cousj/api-client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConsoleClient } from '../../api/client-context';
import { ReadFailure, unwrap } from '../../api/read-failure';
import { DateTime } from '../../components/DateTime';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Button } from '../../components/ui/Button';
import { statusLabel, stepLabel } from './labels';

// What a staff member may sanction from here: ban, deleting and unknown states are refused by the server too.
const SANCTIONABLE = ['active', 'suspended'];

export function MemberPanel({
  userId,
  reportIds,
  onChange,
}: {
  userId: string;
  reportIds: readonly string[];
  onChange: () => void;
}) {
  const { t } = useTranslation();
  const client = useConsoleClient();
  const [action, setAction] = useState<SanctionAction>('warn');
  const [reference] = useState(() => crypto.randomUUID().slice(0, 8));

  // Read once: admin_get_user writes a `user.view` audit row per call, so a refocus must not repeat it. A change
  // of the account (part 3) invalidates the ['sanction'] keys instead; a member opened again within the cache time
  // (5 minutes) shows the earlier read, and the server checks every rule again on any step.
  const member = useQuery({
    queryKey: ['sanction', 'member', userId],
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) => unwrap(await adminGetMember(client, userId, signal)),
  });
  const sanctionable =
    member.data !== undefined && SANCTIONABLE.includes(member.data.account_status);
  const preview = useQuery({
    queryKey: ['sanction', 'preview', userId, action],
    enabled: sanctionable,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrap(await adminPreviewSanction(client, userId, action, signal)),
  });

  if (member.isError && member.data === undefined) {
    return (
      <div className="grid gap-4">
        {member.error instanceof ReadFailure && member.error.code === 'not_found' ? (
          <p role="alert">{t('console.sanctions.member.notFound')}</p>
        ) : (
          <ErrorMessage
            code={member.error instanceof ReadFailure ? member.error.code : 'unknown'}
            reference={reference}
          />
        )}
        <Button variant="outline" onClick={onChange}>
          {t('console.sanctions.member.change')}
        </Button>
      </div>
    );
  }
  if (member.data === undefined) return <p role="status">{t('console.sanctions.loading')}</p>;

  const suspension = action !== 'warn';
  return (
    <div className="grid gap-4">
      <section aria-label={t('console.sanctions.member.title')} className="grid gap-2">
        <h2 className="text-lg font-semibold">{member.data.display_name}</h2>
        <p>
          {t('console.sanctions.member.account', {
            status: statusLabel(t, member.data.account_status),
          })}
        </p>
        {member.data.suspended_until === null ? null : (
          <p>
            {t('console.sanctions.member.suspendedUntil')}{' '}
            <DateTime at={member.data.suspended_until} />
          </p>
        )}
        <div>
          <Button variant="outline" onClick={onChange}>
            {t('console.sanctions.member.change')}
          </Button>
        </div>
      </section>

      {!sanctionable ? (
        <p>{t('console.sanctions.member.closed')}</p>
      ) : (
        <section aria-label={t('console.sanctions.step.legend')} className="grid gap-3">
          <fieldset className="grid gap-1">
            <legend className="font-medium">{t('console.sanctions.step.legend')}</legend>
            {SANCTION_ACTIONS.map((value) => (
              <label key={value} className="flex min-h-12 items-center gap-3">
                <input
                  type="radio"
                  name="sanction-step"
                  value={value}
                  checked={action === value}
                  onChange={() => setAction(value)}
                />
                {stepLabel(t, value)}
              </label>
            ))}
          </fieldset>
          {preview.data === undefined ? null : (
            <p>{t('console.sanctions.hint', { step: stepLabel(t, preview.data.suggested) })}</p>
          )}
          {preview.isError ? (
            <ErrorMessage
              code={preview.error instanceof ReadFailure ? preview.error.code : 'unknown'}
              reference={reference}
            />
          ) : null}
          {preview.data === undefined ? null : (
            <div className="grid gap-1">
              <h3 className="font-medium">{t('console.sanctions.impact.title')}</h3>
              <ul className="grid gap-1">
                {suspension ? (
                  <>
                    <li>
                      {t('console.sanctions.impact.trips', { count: preview.data.trips_cancelled })}
                    </li>
                    <li>
                      {t('console.sanctions.impact.bookings', {
                        count: preview.data.bookings_cancelled,
                      })}
                    </li>
                    <li>
                      {t('console.sanctions.impact.passengers', {
                        count: preview.data.passengers_affected,
                      })}
                    </li>
                    <li>
                      {t('console.sanctions.impact.series', {
                        count: preview.data.series_affected,
                      })}
                    </li>
                  </>
                ) : (
                  <li>{t('console.sanctions.impact.warn')}</li>
                )}
                {reportIds.length > 0 ? (
                  <li>{t('console.sanctions.impact.reports', { count: reportIds.length })}</li>
                ) : null}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
