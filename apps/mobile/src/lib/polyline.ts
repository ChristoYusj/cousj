// A precision-5 encoded polyline (the route get_trip sends, 03 §4.7) as map points. Pure.
import type { LatLng } from '../map/CousjMap';

const OFFSET = 63;
const CONTINUE = 0x20;
const MASK = 0x1f;
// A coordinate's zigzag number fits in 28 bits at 1e5 (360 degrees); a longer run would wrap the shift.
const MAX_SHIFT = 30;

/**
 * The points of an encoded polyline, or null when the text holds a character outside the format. A tail that
 * stops in the middle of a point is dropped: the route is never drawn with an invented point.
 */
export function decodePolyline(text: string): LatLng[] | null {
  const points: LatLng[] = [];
  let at = 0;
  let lat = 0;
  let lng = 0;
  const next = (): number | null => {
    let result = 0;
    let shift = 0;
    for (;;) {
      if (at >= text.length) return null;
      const byte = text.charCodeAt(at) - OFFSET;
      at += 1;
      if (byte < 0 || byte > 0x3f) throw new RangeError('polyline');
      if (shift > MAX_SHIFT) throw new RangeError('polyline');
      result |= (byte & MASK) << shift;
      shift += 5;
      if ((byte & CONTINUE) === 0) return result & 1 ? ~(result >> 1) : result >> 1;
    }
  };
  try {
    while (at < text.length) {
      const dLat = next();
      const dLng = next();
      if (dLat === null || dLng === null) break;
      lat += dLat;
      lng += dLng;
      points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
  } catch {
    return null;
  }
  return points;
}
