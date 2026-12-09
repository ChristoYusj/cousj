// The console's error sentence (design 06 §8.2, §13.2): an RPC's `message` code becomes `errors.<code>`, a
// code this build has no sentence for reads as `errors.unknown` with the caller's reference and nothing the
// server sent, and `edge_blocked` (a WAF's block, 01 §7.4) shows its support ID, with no Retry. Queried by
// role (09 §4.10); every expected text comes from the catalogue.
import en from '@cousj/i18n/en.json';
import { cleanup, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { ErrorMessage } from './ErrorMessage';

const REF = 'req-0f3a9c';

function renderError(props: { code: string; supportId?: string }): HTMLElement {
  render(
    <I18nextProvider i18n={consoleI18n}>
      <ErrorMessage reference={REF} {...props} />
    </I18nextProvider>,
  );
  return screen.getByRole('alert');
}

const unknownText = consoleI18n.t('errors.unknown', { ref: REF });

const CATALOGUE: Record<string, string> = en;

// The keys with tests of their own below: the unknown code, and edge_blocked with its support ID.
const SPECIAL = ['errors.unknown', 'errors.edge_blocked'];
const ERROR_KEYS = Object.keys(CATALOGUE).filter(
  (key) => key.startsWith('errors.') && !SPECIAL.includes(key),
);

// A case's sentence (`errors.<code>.<case>`, 05 §4.4) is not a code: a part of it before a dot is a code
// with its own sentence.
function isCaseKey(key: string): boolean {
  const parts = key.slice('errors.'.length).split('.');
  return parts.some((_, end) => end > 0 && `errors.${parts.slice(0, end).join('.')}` in CATALOGUE);
}

// A sentence that names a value (`{{minutes}}`): the app fills it from the error's details (05 §4.4), which
// the console is not given.
function needsValue(key: string): boolean {
  return (CATALOGUE[key] ?? '').includes('{{');
}

// A test-only sentence with a value, so that case is checked even while the catalogue has none.
const PLANTED = 'errors.test_only_needs_a_value';

// Every code of the catalogue that reads as its own sentence, with no value to fill in.
const OWN_SENTENCE = ERROR_KEYS.filter((key) => !isCaseKey(key) && !needsValue(key));
// Every case key, and every code whose sentence needs a value: each reads as unknown.
const CASES = ERROR_KEYS.filter(isCaseKey);
const NEEDS_VALUE = [...ERROR_KEYS.filter((key) => !isCaseKey(key) && needsValue(key)), PLANTED];

describe('ErrorMessage (design 06 §8.2)', () => {
  beforeAll(() => {
    consoleI18n.addResource('en', 'translation', PLANTED, 'Leave at {{time}} or later');
  });

  afterEach(() => {
    cleanup();
  });

  it('shows the sentence of a code the catalogue has, as an alert', () => {
    expect(renderError({ code: 'forbidden' }).textContent).toBe(consoleI18n.t('errors.forbidden'));
  });

  it.each(OWN_SENTENCE)("shows the catalogue's own sentence for %s", (key) => {
    const code = key.slice('errors.'.length);
    const text = renderError({ code }).textContent;
    expect(text).toBe(consoleI18n.t(key));
    expect(text).not.toContain('{{');
  });

  it.each(['server_said_this', '<img src=x onerror=alert(1)>'])(
    'shows errors.unknown with the reference, and nothing the server sent, for %j',
    (code) => {
      const alert = renderError({ code });
      expect(alert.textContent).toBe(unknownText);
      expect(alert.textContent).toContain(REF);
      expect(alert.textContent).not.toContain(code);
      expect(alert.querySelector('img')).toBeNull();
    },
  );

  it.each(['', 'unknown', 'toString', '__proto__', 'constructor', 'hasOwnProperty'])(
    'reads %j as an unknown code with the reference filled in',
    (code) => {
      expect(renderError({ code }).textContent).toBe(unknownText);
    },
  );

  it.each(NEEDS_VALUE)(
    'reads %s, whose sentence needs a value the console is not given, as unknown: never a raw placeholder',
    (key) => {
      const text = renderError({ code: key.slice('errors.'.length) }).textContent;
      expect(text).toBe(unknownText);
      expect(text).not.toContain('{{');
    },
  );

  it.each(CASES)('reads the case key %s as an unknown code, as the app does', (key) => {
    expect(renderError({ code: key.slice('errors.'.length) }).textContent).toBe(unknownText);
  });

  // A case's sentence (`errors.<code>.<case>`) is not a code: the app's errorText reads it as unknown too.
  it('reads the case key edge_blocked.no_id as an unknown code, as the app does', () => {
    expect(renderError({ code: 'edge_blocked.no_id' }).textContent).toBe(unknownText);
  });

  it('shows edge_blocked with its support ID and no Retry (ADD-SEC)', () => {
    const alert = renderError({ code: 'edge_blocked', supportId: '18205860747014045721' });
    expect(alert.textContent).toBe(
      consoleI18n.t('errors.edge_blocked', { supportId: '18205860747014045721' }),
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows edge_blocked.no_id when the block gave no support ID', () => {
    const alert = renderError({ code: 'edge_blocked' });
    expect(alert.textContent).toBe(consoleI18n.t('errors.edge_blocked.no_id'));
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['<b>x</b>', 'id with spaces', '{{ref}}', 'A'.repeat(65)])(
    'treats the support ID %j, from a page that is not ours, as no ID',
    (supportId) => {
      const alert = renderError({ code: 'edge_blocked', supportId });
      expect(alert.textContent).toBe(consoleI18n.t('errors.edge_blocked.no_id'));
      expect(alert.textContent).not.toContain(supportId);
    },
  );

  it('ignores a support ID on any other code', () => {
    const alert = renderError({ code: 'forbidden', supportId: 'A1-2' });
    expect(alert.textContent).toBe(consoleI18n.t('errors.forbidden'));
  });

  it('offers no Retry for any code', () => {
    renderError({ code: 'network' });
    expect(screen.queryByRole('button')).toBeNull();
  });
});
