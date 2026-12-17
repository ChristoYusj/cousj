// The route's encoded polyline (precision 5), as get_trip sends it for the map (05 M36).
import { decodePolyline } from './polyline';

describe('decodePolyline', () => {
  it('decodes the reference example of the format', () => {
    // From the format's own documentation (Google's encoded polyline algorithm).
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  it('answers an empty line for no text', () => {
    expect(decodePolyline('')).toEqual([]);
  });

  it('stops at a truncated tail instead of inventing a point', () => {
    expect(decodePolyline('_p~iF~ps|U_ulL')).toEqual([{ lat: 38.5, lng: -120.2 }]);
  });

  it('drops a tail cut inside a number as well', () => {
    expect(decodePolyline('_p~iF~ps|U_ul')).toEqual([{ lat: 38.5, lng: -120.2 }]);
  });

  it('answers null for a number longer than any coordinate can be', () => {
    expect(decodePolyline('~~~~~~~~~??')).toBeNull();
  });

  it('answers null for a character outside the alphabet', () => {
    expect(decodePolyline('_p~iF ~ps|U')).toBeNull();
  });
});
