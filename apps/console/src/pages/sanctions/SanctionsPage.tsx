// C06 Sanctions (design 06 §9.3, DS-08): find a member (or arrive from a report with ?user= and ?report=), see the
// account, choose a step (warning, 7 or 30 days of suspension), read what it would do (admin_preview_sanction, nothing
// written), give a reason, and apply it (admin_apply_sanction); a suspension recorded here can be lifted at once
// (admin_lift_sanction). The reports named in the address (at most 20) are the ones the step closes. The ban is the
// next part's. The router's guard and the server's `require_staff` decide who may open it, and the server checks every
// rule again (R-3, R-15: staff, self, involved party, reason); this page only keeps the staff member from sending what
// it would refuse. Everything shown is a name, a count or an account state: no e-mail, role or coordinate is read.
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MemberPanel } from './MemberPanel';
import { MemberSearch } from './MemberSearch';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_REPORTS = 20;

/** The well-formed, distinct report ids of the address, at most the server's 20. */
export function reportIdsOf(params: URLSearchParams): string[] {
  const ids = params.getAll('report').filter((id) => UUID.test(id));
  return [...new Set(ids.map((id) => id.toLowerCase()))].slice(0, MAX_REPORTS);
}

export function SanctionsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const user = params.get('user');
  const userId = user !== null && UUID.test(user) ? user.toLowerCase() : null;
  const reportIds = reportIdsOf(params);
  const choose = (id: string | null) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (id === null) next.delete('user');
      else next.set('user', id);
      return next;
    });

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">{t('console.sanctions.title')}</h1>
      {userId === null ? (
        <MemberSearch onChoose={choose} />
      ) : (
        <MemberPanel userId={userId} reportIds={reportIds} onChange={() => choose(null)} />
      )}
    </div>
  );
}
