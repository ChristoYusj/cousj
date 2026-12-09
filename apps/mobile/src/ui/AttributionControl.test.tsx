// AttributionControl (07 §5.3, §6.1; 01 §9.3): "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", always
// shown, in the caption role in onSurfaceVariant (never a base-map grey: OSMF asks for an easy-to-read
// credit) on an 82 % white plate padded 2 / 6 dp; it is a link to the OpenStreetMap copyright page, opened in
// the system browser, with a 48 dp target.
import { tokens } from '@cousj/design-tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { renderWithI18n } from '../test/render';
import { expectTouchTarget } from '../test/touch-target';
import { AttributionControl } from './AttributionControl';

const CREDIT = 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap';
const { sys } = tokens.color;

describe('AttributionControl (07 §5.3)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows the credit whole, in onSurfaceVariant', async () => {
    await renderWithI18n(<AttributionControl />);
    expect(screen.getByText(CREDIT)).toHaveStyle({ color: sys.onSurfaceVariant });
    expect(screen.getByText(CREDIT).props.numberOfLines).toBeUndefined();
  });

  it('sits on an 82 % white plate padded 2 / 6 dp', async () => {
    await renderWithI18n(<AttributionControl />);
    expect(screen.getByTestId('map-attribution')).toHaveStyle({
      backgroundColor: 'rgba(255, 255, 255, 0.82)',
      paddingVertical: 2,
      paddingHorizontal: 6,
    });
  });

  it('is a link with a hint, a 48 dp target, that opens the OpenStreetMap copyright page', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderWithI18n(<AttributionControl />);
    const link = screen.getByRole('link', { name: CREDIT });
    expect(link.props.accessibilityHint).toBe('Opens the map data licence in your browser');
    expectTouchTarget(link);
    await fireEvent.press(link);
    expect(openURL).toHaveBeenCalledWith('https://www.openstreetmap.org/copyright');
  });

  it('does not throw when the browser cannot open', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    await renderWithI18n(<AttributionControl />);
    await fireEvent.press(screen.getByRole('link', { name: CREDIT }));
    expect(screen.getByText(CREDIT)).toBeOnTheScreen();
  });
});
