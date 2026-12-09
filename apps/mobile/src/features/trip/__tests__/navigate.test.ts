// The Navigate hand-off's URL builders (04 §4.4.2) against 04 §4.4.3's unit cases.
import { geoIntentUrl, googleMapsUrl, type NavStop, wazeUrl } from '../navigate';

const stop = (n: number): NavStop => ({
  lat: 33.87 + n / 1000,
  lng: 35.52 + n / 1000,
  label: `Stop ${n}`,
});
const CAMPUS: NavStop = { lat: 33.8655432, lng: 35.5634561, label: 'CST' };

/** The query of a URL, decoded, so a test reads values and not their encoding. */
function query(url: string): Record<string, string> {
  const raw = url.slice(url.indexOf('?') + 1);
  return Object.fromEntries(
    raw.split('&').map((pair) => {
      const [key = '', value = ''] = pair.split('=');
      return [decodeURIComponent(key), decodeURIComponent(value)];
    }),
  );
}

describe('googleMapsUrl', () => {
  it('sends one stop as the destination, with no waypoints parameter', () => {
    const { url, covers } = googleMapsUrl([CAMPUS], false);
    expect(url.startsWith('https://www.google.com/maps/dir/?')).toBe(true);
    expect(query(url)).toEqual({
      api: '1',
      destination: '33.86554,35.56346',
      travelmode: 'driving',
      dir_action: 'navigate',
    });
    expect(url).not.toContain('waypoints');
    expect(covers).toBe(1);
  });

  it('on the app path sends 4 pickups as waypoints, in order, and the campus as the destination', () => {
    const { url, covers } = googleMapsUrl([stop(1), stop(2), stop(3), stop(4), CAMPUS], false);
    const q = query(url);
    expect(q.waypoints).toBe(
      '33.87100,35.52100|33.87200,35.52200|33.87300,35.52300|33.87400,35.52400',
    );
    expect(q.destination).toBe('33.86554,35.56346');
    expect(covers).toBe(5);
  });

  it('on the browser path keeps 3 waypoints and ends at the 4th stop, never skipping one', () => {
    const { url, covers } = googleMapsUrl([stop(1), stop(2), stop(3), stop(4), CAMPUS], true);
    const q = query(url);
    expect(q.waypoints).toBe('33.87100,35.52100|33.87200,35.52200|33.87300,35.52300');
    expect(q.destination).toBe('33.87400,35.52400');
    expect(covers).toBe(4);
  });

  it('on the app path stops at 9 waypoints and a destination', () => {
    const many = Array.from({ length: 12 }, (_, i) => stop(i + 1));
    const { url, covers } = googleMapsUrl(many, false);
    const q = query(url);
    expect(q.waypoints?.split('|')).toHaveLength(9);
    expect(q.destination).toBe('33.88000,35.53000');
    expect(covers).toBe(10);
    expect(url.length).toBeLessThan(2048);
  });

  it('takes exactly 4 stops in a browser and exactly 10 in the app with nothing cut', () => {
    const four = googleMapsUrl([stop(1), stop(2), stop(3), CAMPUS], true);
    expect(query(four.url).destination).toBe('33.86554,35.56346');
    expect(four.covers).toBe(4);
    const ten = Array.from({ length: 10 }, (_, i) => stop(i + 1));
    const app = googleMapsUrl(ten, false);
    expect(query(app.url).waypoints?.split('|')).toEqual(
      ten.slice(0, 9).map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`),
    );
    expect(query(app.url).destination).toBe('33.88000,35.53000');
    expect(app.covers).toBe(10);
  });

  it('encodes the separators: "|" as %7C and "," as %2C, with nothing left raw', () => {
    const { url } = googleMapsUrl([stop(1), CAMPUS], false);
    expect(url).toContain('waypoints=33.87100%2C35.52100');
    expect(url).toContain('destination=33.86554%2C35.56346');
    const { url: two } = googleMapsUrl([stop(1), stop(2), CAMPUS], false);
    expect(two).toContain('%7C');
    expect(two.slice(two.indexOf('?'))).not.toMatch(/[|,]/);
  });

  it('never carries a stop label: only coordinates leave the phone', () => {
    const { url } = googleMapsUrl([{ ...stop(1), label: 'Maya K.' }, CAMPUS], false);
    expect(url).not.toMatch(/Maya|CST|Stop/);
  });

  it('refuses an empty list', () => {
    expect(() => googleMapsUrl([], false)).toThrow('no_stops');
  });

  it('refuses a coordinate that is not a finite point on the globe', () => {
    expect(() => googleMapsUrl([{ ...CAMPUS, lat: Number.NaN }], false)).toThrow('invalid_stop');
    expect(() => googleMapsUrl([{ ...CAMPUS, lat: 91 }], false)).toThrow('invalid_stop');
    expect(() => googleMapsUrl([{ ...CAMPUS, lng: -180.5 }], false)).toThrow('invalid_stop');
    expect(() => googleMapsUrl([stop(1), { ...CAMPUS, lng: Infinity }], true)).toThrow(
      'invalid_stop',
    );
  });
});

describe('wazeUrl', () => {
  it('sends the next stop only, to 5 decimals, and starts navigating', () => {
    expect(wazeUrl(CAMPUS)).toBe(
      'https://waze.com/ul?ll=33.86554%2C35.56346&navigate=yes&utm_source=cousj',
    );
  });

  it('carries no label and refuses a bad coordinate', () => {
    expect(wazeUrl({ ...stop(1), label: 'Maya K.' })).not.toContain('Maya');
    expect(() => wazeUrl({ ...CAMPUS, lat: Number.POSITIVE_INFINITY })).toThrow('invalid_stop');
  });
});

describe('geoIntentUrl', () => {
  it('sends the next stop with the fixed label "Next stop", never a name', () => {
    expect(geoIntentUrl({ ...stop(1), label: 'Maya K.' })).toBe(
      'geo:0,0?q=33.87100,35.52100(Next%20stop)',
    );
  });

  it('writes a negative coordinate with its sign and refuses a bad one', () => {
    expect(geoIntentUrl({ lat: -33.8655432, lng: -35.5, label: '' })).toBe(
      'geo:0,0?q=-33.86554,-35.50000(Next%20stop)',
    );
    expect(() => geoIntentUrl({ ...CAMPUS, lng: 200 })).toThrow('invalid_stop');
  });
});
