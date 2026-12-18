// The member of the sanctions page: the account (name, state, end of a suspension), the ladder hint, the step with what
// it would do (admin_preview_sanction: nothing is written), and the two writes: apply the step (admin_apply_sanction)
// and lift the suspension or the ban that stands (admin_lift_sanction, the id from the member read). A ban and the lift
// of a ban are shown to an admin only (06 §9.3; the server refuses anyone else) and ask for a typed word. Both go through the console's
// ReasonDialog: one request id for its whole life (a retry replays the request, 03 §1.4), and a refused call keeps the
// dialog and its text. The server decides who may act and checks every rule again (R-3, R-15). Account states and steps
// the server may add later read as a generic label, never as the raw value.
import {
  adminApplySanction,
  adminGetMember,
  adminLiftSanction,
  adminPreviewSanction,
  adminWhoami,
  SANCTION_ACTIONS,
  type SanctionAction,
  type SanctionApplied,
} from '@cousj/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConsoleClient } from '../../api/client-context';
import { ReadFailure, unwrap } from '../../api/read-failure';
import { DateTime } from '../../components/DateTime';
import { ErrorMessage } from '../../components/ErrorMessage';
import { ReasonDialog, type ReasonResult } from '../../components/ReasonDialog';
import { Button } from '../../components/ui/Button';
import { statusLabel, stepLabel } from './labels';

// What a staff member may sanction from here: banned, deleting and unknown states are refused by the server too.
const SANCTIONABLE = ['active', 'suspended'];
// Long enough for a slow link, short enough that a stuck call frees the dialog; the request id makes a retry safe.
const CALL_LIMIT_MS = 20_000;

class CallFailed extends Error {}

type Dialog = 'apply' | 'lift';
type Outcome =
  { kind: 'applied'; data: SanctionApplied } | { kind: 'lifted'; status: string; ban: boolean };

export function MemberPanel({
  userId,
  reportIds,
  onChange,
  onApplied,
}: {
  userId: string;
  reportIds: readonly string[];
  onChange: () => void;
  /** Called once a step is recorded, so the page drops the reports it closed. */
  onApplied: () => void;
}) {
  const { t } = useTranslation();
  const client = useConsoleClient();
  const [picked, setPicked] = useState<SanctionAction>('warn');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [reference, setReference] = useState(() => crypto.randomUUID().slice(0, 8));
  const queryClient = useQueryClient();
  // True from the click to the answer: the mutation's own pending flag reaches the screen a tick later.
  const inFlight = useRef(false);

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
  // Whether the caller holds the admin role: it only shows or hides the ban controls, and the server decides (R-3).
  // The same read as the report page's, shared through its key; asked once the member is known.
  const whoami = useQuery({
    queryKey: ['whoami'],
    staleTime: 5 * 60_000,
    enabled: member.data !== undefined,
    queryFn: async ({ signal }) => unwrap(await adminWhoami(client, signal)),
  });
  const admin = whoami.data?.roles.includes('admin') === true;
  const steps = SANCTION_ACTIONS.filter((value) => value !== 'ban' || admin);
  // A step the caller may no longer take (the caller's role read again) falls back to the warning, except while its
  // dialog is open: that dialog keeps the step it opened with, and the server answers for the role (a ban never turns
  // into a warning under the member's eyes).
  const action = steps.includes(picked) || dialog === 'apply' ? picked : 'warn';
  const preview = useQuery({
    queryKey: ['sanction', 'preview', userId, action],
    enabled: sanctionable,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrap(await adminPreviewSanction(client, userId, action, signal)),
  });

  // A change of the account reads the member and the preview again (the keys share the 'sanction' prefix).
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['sanction'] });
  const apply = useMutation({
    onMutate: (result: ReasonResult) => setReference(result.clientRequestId.slice(0, 8)),
    mutationFn: async (result: ReasonResult) => {
      const answer = await adminApplySanction(
        client,
        {
          userId,
          action,
          reason: result.reason,
          userMessage: result.userMessage,
          reportIds,
          clientRequestId: result.clientRequestId,
        },
        AbortSignal.timeout(CALL_LIMIT_MS),
      );
      if (answer.error !== null) throw new CallFailed(answer.error.code);
      return answer.data;
    },
    onSuccess: async (data) => {
      setOutcome({ kind: 'applied', data });
      setDialog(null);
      onApplied();
      await refresh();
    },
  });
  const standingId = member.data?.active_action_id ?? null;
  // What stands: a ban lifts only by an admin (a fresh sign-in is the server's rule, shown as it answers).
  const banStands = member.data?.account_status === 'banned';
  const canLift =
    standingId !== null && (member.data?.account_status === 'suspended' || (banStands && admin));
  const lift = useMutation({
    onMutate: (result: ReasonResult) => setReference(result.clientRequestId.slice(0, 8)),
    mutationFn: async (result: ReasonResult) => {
      if (standingId === null) throw new CallFailed('invalid_state');
      const answer = await adminLiftSanction(
        client,
        {
          actionId: standingId,
          reason: result.reason,
          clientRequestId: result.clientRequestId,
        },
        AbortSignal.timeout(CALL_LIMIT_MS),
      );
      if (answer.error !== null) throw new CallFailed(answer.error.code);
      return answer.data;
    },
    onSuccess: async (data) => {
      setOutcome({ kind: 'lifted', status: data.status, ban: banStands });
      setDialog(null);
      await refresh();
    },
  });
  const run = (mutation: typeof apply | typeof lift) => (result: ReasonResult) => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(result, {
      onSettled: () => {
        inFlight.current = false;
      },
    });
  };
  const failure = (error: unknown) => (error instanceof CallFailed ? error.message : 'unknown');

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
  const step = t(`console.sanctions.button.${action}`);
  const impact =
    preview.data === undefined ? null : (
      <Impact
        suspension={suspension}
        ban={action === 'ban'}
        counts={preview.data}
        reports={reportIds.length}
      />
    );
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
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={onChange}>
            {t('console.sanctions.member.change')}
          </Button>
          {canLift ? (
            <Button
              variant="outline"
              onClick={() => {
                lift.reset();
                setDialog('lift');
              }}
            >
              {banStands
                ? t('console.sanctions.lift.ban.button')
                : t('console.sanctions.lift.button')}
            </Button>
          ) : null}
        </div>
      </section>

      {outcome === null ? null : (
        <section className="grid gap-1 rounded-md border border-border p-4">
          <div role="status" className="grid gap-1">
            {outcome.kind === 'lifted' ? (
              <p>
                {outcome.ban
                  ? t('console.sanctions.lift.ban.done', { status: statusLabel(t, outcome.status) })
                  : t('console.sanctions.lift.done', { status: statusLabel(t, outcome.status) })}
              </p>
            ) : (
              <>
                <p>
                  {outcome.data.action === 'warn'
                    ? t('console.sanctions.done.warn')
                    : outcome.data.action === 'ban'
                      ? t('console.sanctions.done.ban')
                      : t('console.sanctions.done.suspend')}
                </p>
                <Impact
                  suspension={outcome.data.action !== 'warn'}
                  ban={outcome.data.action === 'ban'}
                  counts={outcome.data}
                  reports={outcome.data.reports_actioned}
                />
              </>
            )}
          </div>
        </section>
      )}

      {!sanctionable ? (
        <p>{t('console.sanctions.member.closed')}</p>
      ) : (
        <section aria-label={t('console.sanctions.step.legend')} className="grid gap-3">
          <fieldset className="grid gap-1">
            <legend className="font-medium">{t('console.sanctions.step.legend')}</legend>
            {steps.map((value) => (
              <label key={value} className="flex min-h-12 items-center gap-3">
                <input
                  type="radio"
                  name="sanction-step"
                  value={value}
                  checked={action === value}
                  onChange={() => setPicked(value)}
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
          {impact === null ? null : (
            <div className="grid gap-1">
              <h3 className="font-medium">{t('console.sanctions.impact.title')}</h3>
              {impact}
            </div>
          )}
          <div>
            <Button
              disabled={preview.data === undefined}
              onClick={() => {
                apply.reset();
                setPicked(action);
                setDialog('apply');
              }}
            >
              {step}
            </Button>
          </div>
        </section>
      )}

      <ReasonDialog
        open={dialog === 'apply'}
        onOpenChange={(open) => setDialog(open ? 'apply' : null)}
        title={step}
        confirmLabel={
          action === 'ban'
            ? t('console.sanctions.confirm.ban')
            : suspension
              ? t('console.sanctions.confirm.suspend')
              : t('console.sanctions.confirm.warn')
        }
        confirmWord={action === 'ban' ? t('console.sanctions.ban.word') : undefined}
        allowUserMessage
        pending={apply.isPending}
        consequence={
          <div className="grid gap-1">
            <p>{t('console.sanctions.dialog.target', { name: member.data.display_name })}</p>
            {impact}
            <p>{t('console.sanctions.dialog.informed')}</p>
            {apply.error === null ? null : (
              <ErrorMessage code={failure(apply.error)} reference={reference} />
            )}
          </div>
        }
        onConfirm={run(apply)}
      />
      <ReasonDialog
        open={dialog === 'lift'}
        onOpenChange={(open) => setDialog(open ? 'lift' : null)}
        title={
          banStands ? t('console.sanctions.lift.ban.title') : t('console.sanctions.lift.title')
        }
        confirmLabel={
          banStands ? t('console.sanctions.lift.ban.confirm') : t('console.sanctions.lift.confirm')
        }
        confirmWord={banStands ? t('console.sanctions.lift.ban.word') : undefined}
        pending={lift.isPending}
        consequence={
          <div className="grid gap-1">
            <p>{t('console.sanctions.dialog.target', { name: member.data.display_name })}</p>
            <p>
              {banStands
                ? t('console.sanctions.lift.ban.summary')
                : t('console.sanctions.lift.summary')}
            </p>
            {lift.error === null ? null : (
              <ErrorMessage code={failure(lift.error)} reference={reference} />
            )}
          </div>
        }
        onConfirm={run(lift)}
      />
    </div>
  );
}

/** What a step does: the counts of a suspension (or the line for a warning) and the reports it closes. */
function Impact({
  suspension,
  ban = false,
  counts,
  reports,
}: {
  suspension: boolean;
  ban?: boolean;
  counts: {
    trips_cancelled: number;
    bookings_cancelled: number;
    passengers_affected?: number;
    series_affected?: number;
  };
  reports: number;
}) {
  const { t } = useTranslation();
  return (
    <ul className="grid gap-1">
      {suspension ? (
        <>
          <li>{t('console.sanctions.impact.trips', { count: counts.trips_cancelled })}</li>
          <li>{t('console.sanctions.impact.bookings', { count: counts.bookings_cancelled })}</li>
          {counts.passengers_affected === undefined ? null : (
            <li>
              {t('console.sanctions.impact.passengers', { count: counts.passengers_affected })}
            </li>
          )}
          {counts.series_affected === undefined ? null : (
            <li>{t('console.sanctions.impact.series', { count: counts.series_affected })}</li>
          )}
          {ban ? <li>{t('console.sanctions.impact.ban')}</li> : null}
        </>
      ) : (
        <li>{t('console.sanctions.impact.warn')}</li>
      )}
      {reports > 0 ? <li>{t('console.sanctions.impact.reports', { count: reports })}</li> : null}
    </ul>
  );
}
