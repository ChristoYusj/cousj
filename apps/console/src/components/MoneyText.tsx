// MoneyText (design 06 §8.2, R-9): amounts are integers in minor units (US cents) end to end and are
// formatted only here, with " (test)" while the provider is the MockWallet (R-14). Integer arithmetic only,
// so no floating-point rounding reaches the screen.
import { useTranslation } from 'react-i18next';

/** An amount in minor units (US cents): a safe integer, branded so a dollar value cannot pass for one. */
export type Minor = number & { readonly __minor: true };

/** Checks and brands an amount that the server sent in minor units. */
export function minor(value: number): Minor {
  if (!Number.isSafeInteger(value)) throw new RangeError('an amount in minor units is an integer');
  return value as Minor;
}

function format(amount: Minor): string {
  const sign = amount < 0 ? '-' : '';
  const cents = Math.abs(amount);
  const dollars = Math.trunc(cents / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(cents % 100).padStart(2, '0')}`;
}

export function MoneyText({ amount, test = false }: { amount: Minor; test?: boolean }) {
  const { t } = useTranslation();
  const text = format(amount);
  return <>{test ? t('console.money.test', { amount: text }) : text}</>;
}
