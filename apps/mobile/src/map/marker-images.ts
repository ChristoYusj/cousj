// The marker images the route map's layers name (07 §6.4 "Marker images"; B14b part E), registered on the map
// by RouteMap through MapLibre's `Images`. The PNGs are generated from SVG by tools/markers/markers.ts at @1x,
// @2x and @3x; Metro resolves the file for the phone's density and MapLibre gets its scale, so a marker is
// drawn at its size in dp. The numbered stops, the cluster pins and the chips are not here: they carry text in
// the phone's own font and are drawn on the phone by the chip helper (a later part).
import type { ImagesProps } from '@maplibre/maplibre-react-native';
import campus from '../../assets/map/markers/mk-campus.png';
import campusBlock from '../../assets/map/markers/mk-campus-block.png';
import pickup from '../../assets/map/markers/mk-pickup.png';
import start from '../../assets/map/markers/mk-start.png';
import { MARKER_IMAGE } from './route-layers';

/** One stable object, so the markers are uploaded once, not on each render. */
export const MARKER_IMAGES: ImagesProps['images'] = {
  [MARKER_IMAGE.departure]: start,
  [MARKER_IMAGE.mine]: pickup,
  [MARKER_IMAGE.campus]: campus,
  [MARKER_IMAGE.campusBlock]: campusBlock,
};
