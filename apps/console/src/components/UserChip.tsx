// The member chip (design 06 §8.2): the display name only, never a role, a faculty or a badge (AC-20,
// S0-19, S0-20); "Deleted member" for a pseudonymised account, whose id the row carries as null (02 §5);
// a link to /users/:id only when the caller says the viewer may open that member, otherwise plain text.
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export interface ChipMember {
  id: string;
  displayName: string;
}

export function UserChip({
  member,
  canOpen = false,
}: {
  member: ChipMember | null;
  canOpen?: boolean;
}) {
  const { t } = useTranslation();
  if (member === null) {
    return <span className="text-muted-foreground">{t('console.member.deleted')}</span>;
  }
  if (!canOpen) return <span>{member.displayName}</span>;
  return (
    <Link
      to={`/users/${encodeURIComponent(member.id)}`}
      className="inline-flex min-h-12 items-center rounded-md text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
    >
      {member.displayName}
    </Link>
  );
}
