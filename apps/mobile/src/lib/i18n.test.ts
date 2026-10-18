import { createI18n } from './i18n';

describe('createI18n: 05 §13.1 on the flat catalogue of @cousj/i18n', () => {
  it('reads flat keys, so a key and its .a11y child can both exist', async () => {
    const i18n = await createI18n({
      'trip.pickupRange': '{{from}} – {{to}} pickup',
      'trip.pickupRange.a11y': 'Pickup between {{from}} and {{to}}',
    });
    expect(i18n.t('trip.pickupRange', { from: '07:39', to: '07:43' })).toBe('07:39 – 07:43 pickup');
    expect(i18n.t('trip.pickupRange.a11y', { from: '07:39', to: '07:43' })).toBe(
      'Pickup between 07:39 and 07:43',
    );
  });

  it('is English only and does not escape (React Native Text renders no markup)', async () => {
    const i18n = await createI18n({ 'home.note': 'A & B {{x}}' });
    expect(i18n.language).toBe('en');
    expect(i18n.t('home.note', { x: '<b>' })).toBe('A & B <b>');
  });

  it('uses the English plural forms', async () => {
    const i18n = await createI18n({
      'trip.seatsLeft_one': '{{count}} seat left',
      'trip.seatsLeft_other': '{{count}} seats left',
    });
    expect(i18n.t('trip.seatsLeft', { count: 1 })).toBe('1 seat left');
    expect(i18n.t('trip.seatsLeft', { count: 3 })).toBe('3 seats left');
  });

  it('serves the pseudo-locale when asked', async () => {
    const i18n = await createI18n({ 'home.offerRide': 'Offer a ride' }, { pseudo: true });
    expect(i18n.t('home.offerRide')).toMatch(/^\[Óƒƒéŕ á ŕíðé~+\]$/);
  });
});
