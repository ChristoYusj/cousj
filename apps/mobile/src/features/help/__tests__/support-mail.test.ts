// M67's Contact support and Report a problem (05 M67, B26): a mailto: link to the public support address with
// the app version and a support code, and no personal data prefilled (no name, e-mail, member id or trip).
// The support code names the build only: its environment, the phone's platform and the commit. The body's
// lines end in CRLF, as RFC 6068 asks of a mailto body (review round 1).
import en from '@cousj/i18n/en.json';
import { createI18n } from '../../../lib/i18n';
import { supportCode, supportMailUrl, type MailBuild } from '../support-mail';

const build: MailBuild = {
  version: '1.0.0',
  build: '7',
  commit: 'abc1234def5678',
  environment: 'staging',
  platform: 'android',
};
const ADDRESS = 'support@demo.usj.test';

async function translator() {
  const i18n = await createI18n(en);
  return (key: string, options?: Record<string, unknown>) => i18n.t(key, options);
}

/** The link's address and its two fields, decoded. */
function parts(url: string) {
  expect(url.startsWith('mailto:')).toBe(true);
  const [address, query = ''] = url.slice('mailto:'.length).split('?');
  const fields = new URLSearchParams(query);
  return {
    address,
    keys: [...fields.keys()],
    subject: fields.get('subject'),
    body: fields.get('body'),
  };
}

describe('supportCode', () => {
  it('names the environment, the platform and the short commit, nothing about the member', () => {
    expect(supportCode(build)).toBe('staging-android-abc1234');
    expect(supportCode({ ...build, platform: 'ios' })).toBe('staging-ios-abc1234');
  });

  it('says unknown for what the build does not report', () => {
    expect(supportCode({ ...build, environment: null, commit: null })).toBe(
      'unknown-android-unknown',
    );
  });
});

describe('supportMailUrl', () => {
  it('writes to the address with a subject and the version and code under an empty first line', async () => {
    const { address, keys, subject, body } = parts(
      supportMailUrl(ADDRESS, 'contact', build, await translator()),
    );
    expect(address).toBe(ADDRESS);
    expect(keys).toEqual(['subject', 'body']);
    expect(subject).toBe('CoUSJ support');
    expect(body).toBe(
      '\r\n\r\n--\r\nApp version: 1.0.0 (build 7)\r\nSupport code: staging-android-abc1234',
    );
  });

  it('gives a problem report its own subject and the same lines', async () => {
    const { subject, body } = parts(supportMailUrl(ADDRESS, 'problem', build, await translator()));
    expect(subject).toBe('CoUSJ: a problem with the app');
    expect(body).toBe(
      '\r\n\r\n--\r\nApp version: 1.0.0 (build 7)\r\nSupport code: staging-android-abc1234',
    );
  });

  it('encodes the subject and the body, so their text adds no field to the link', () => {
    const t = (key: string) =>
      key === 'help.mail.subject.contact' ? 'a&cc=other@demo.usj.test?b#c' : key;
    const { keys, subject } = parts(supportMailUrl(ADDRESS, 'contact', build, t));
    expect(keys).toEqual(['subject', 'body']);
    expect(subject).toBe('a&cc=other@demo.usj.test?b#c');
  });

  it('says unknown for a version or build the phone does not report', async () => {
    const { body } = parts(
      supportMailUrl(
        ADDRESS,
        'contact',
        { ...build, version: null, build: null },
        await translator(),
      ),
    );
    expect(body).toContain('App version: unknown (build unknown)');
  });
});
