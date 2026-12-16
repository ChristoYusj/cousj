// MoneyText (design 06 §8.2, R-9): integer minor units (US cents) in, "$1.65" out, formatted only here, with
// " (test)" while the provider is the MockWallet. Expected text comes from the catalogue.
import { cleanup, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { MoneyText, minor } from './MoneyText';

afterEach(cleanup);

function text(amount: number, test = false): string {
  render(
    <I18nextProvider i18n={consoleI18n}>
      <span data-testid="money">
        <MoneyText amount={minor(amount)} test={test} />
      </span>
    </I18nextProvider>,
  );
  return screen.getByTestId('money').textContent ?? '';
}

describe('MoneyText', () => {
  it.each([
    [165, '$1.65'],
    [0, '$0.00'],
    [5, '$0.05'],
    [100000, '$1,000.00'],
    [-250, '-$2.50'],
  ])('%i minor units read %s', (amount, expected) => {
    expect(text(amount)).toBe(expected);
  });

  it('adds the test marker while the provider is the MockWallet (R-14)', () => {
    expect(text(165, true)).toBe(consoleI18n.t('console.money.test', { amount: '$1.65' }));
  });

  it('refuses an amount that is not a safe integer', () => {
    expect(() => minor(1.5)).toThrow(RangeError);
    expect(() => minor(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});
