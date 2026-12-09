// M67's mail (05 M67: "mailto with the app version and a support code, no personal data prefilled"; B26). The
// link goes to the public support address, which @cousj/schemas keeps only as one plain address. The subject
// and the body are encoded, so no text of theirs adds a field to the link. The body leaves the first lines
// empty for the member, then the app version and the support code, each line ended in CRLF (RFC 6068): the build's environment, the phone's
// platform and the short commit. Nothing about the member (name, e-mail, id, trip) is put in.

export interface MailBuild {
  version: string | null;
  build: string | null;
  commit: string | null;
  environment: string | null;
  platform: 'android' | 'ios';
}

export type MailKind = 'contact' | 'problem';

type Translate = (key: string, options?: Record<string, unknown>) => string;

const UNKNOWN = 'unknown';

/** The build, as support reads it: "staging-android-abc1234". */
export function supportCode({ environment, platform, commit }: MailBuild): string {
  return `${environment ?? UNKNOWN}-${platform}-${commit === null ? UNKNOWN : commit.slice(0, 7)}`;
}

export function supportMailUrl(
  address: string,
  kind: MailKind,
  build: MailBuild,
  t: Translate,
): string {
  const subject =
    kind === 'contact' ? t('help.mail.subject.contact') : t('help.mail.subject.problem');
  const body = [
    '',
    '',
    '--',
    t('help.mail.version', { version: build.version ?? UNKNOWN, build: build.build ?? UNKNOWN }),
    t('help.mail.code', { code: supportCode(build) }),
  ].join('\r\n');
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
