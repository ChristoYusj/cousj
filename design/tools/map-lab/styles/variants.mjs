// CoUSJ map-lab: per-variant style overrides on top of OpenFreeMap base styles.
// Base styles (MIT repo; designs CC BY 4.0 via OpenMapTiles forks) are cached in styles/<name>.base.json.
// Each variant = { base, overlay: {...colours for route + pins}, transform(style) }.

import fs from 'node:fs';

const EN_LABEL = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
// Fri 2 Oct 2026 (section 2 review): one place, one representation. The base map's own campus POI (a school or college
// within 200 m of a USJ campus point) is dropped, because our CampusMarker names the campus (07 §6.3).
const CAMPUSES = JSON.parse(fs.readFileSync(new URL('../../../../docs/design/campuses.json', import.meta.url), 'utf8')).campuses;
function campusZones(radiusM = 200, n = 32) {
  return { type: 'MultiPolygon', coordinates: CAMPUSES.map(c => {
    const ring = [];
    for (let i = 0; i <= n; i++) {
      const t = (i % n) / n * 2 * Math.PI;
      ring.push([c.lon + (radiusM * Math.sin(t)) / (111320 * Math.cos(c.lat * Math.PI / 180)), c.lat + (radiusM * Math.cos(t)) / 110540]);
    }
    return [ring];
  }) };
}
const NOT_OUR_CAMPUS = ['!', ['all', ['match', ['get', 'class'], ['college', 'school'], true, false], ['within', campusZones()]]];
// OpenMapTiles sets name:latin only when a Latin-script name exists (name_en falls back to the Arabic name, so it is not used)
const HAS_LATIN = ['any', ['has', 'name:en'], ['has', 'name:latin']];

// helpers ---------------------------------------------------------------
const byId = (s, id) => s.layers.find(l => l.id === id);
function paint(s, ids, prop, value) {
  for (const id of [].concat(ids)) { const l = byId(s, id); if (l) { l.paint = l.paint || {}; l.paint[prop] = value; } }
}
function hide(s, pred) {
  for (const l of s.layers) if (pred(l)) { l.layout = l.layout || {}; l.layout.visibility = 'none'; }
}
function eachLayer(s, pred, fn) { for (const l of s.layers) if (pred(l)) fn(l); }
const isRoadLine = l => l.type === 'line' && l['source-layer'] === 'transportation';
const isCasing = l => /casing/.test(l.id);
const isNameLabel = l => l.type === 'symbol' && l.layout && JSON.stringify(l.layout['text-field'] || '').includes('name:latin');

// English-only labels (the app UI is English; base styles print "Latin\nArabic").
function englishLabels(s) { eachLayer(s, isNameLabel, l => { l.layout['text-field'] = EN_LABEL; }); }

function quietText(s, pred, color, halo = '#ffffff', haloW = 1.4) {
  eachLayer(s, l => l.type === 'symbol' && pred(l), l => {
    l.paint = l.paint || {}; l.paint['text-color'] = color; l.paint['text-halo-color'] = halo; l.paint['text-halo-width'] = haloW;
  });
}

// variants --------------------------------------------------------------
export const VARIANTS = {
  // A: Google-like. OpenFreeMap Liberty as published, only labels switched to English.
  A: {
    name: 'Google-like (Liberty)', base: 'liberty',
    overlay: { route: '#232C69', casing: '#ffffff', mine: '#007A74', campus: '#232C69', pin: '#ffffff' },
    transform(s) { englishLabels(s); return s; }
  },

  // B: Uber-like. Positron, fully greyscale, quiet labels, near-black route, crisp white pins.
  B: {
    name: 'Uber-like (Positron mono)', base: 'positron',
    overlay: { route: '#111214', casing: '#ffffff', mine: '#111214', campus: '#111214', pin: '#ffffff', mono: true },
    transform(s) {
      englishLabels(s);
      paint(s, 'background', 'background-color', '#EEEEEE');
      paint(s, 'park', 'fill-color', '#E4E6E4');
      paint(s, 'landcover_wood', 'fill-color', '#E2E4E2');
      paint(s, 'landuse_residential', 'fill-color', '#EBEBEB');
      paint(s, 'building', 'fill-color', '#E2E2E2');
      paint(s, 'water', 'fill-color', '#D3D7DB');
      paint(s, 'waterway', 'line-color', '#D3D7DB');
      eachLayer(s, isRoadLine, l => {
        if (/rail/.test(l.id)) return;
        l.paint['line-color'] = isCasing(l) ? '#DADADA' : '#FFFFFF';
      });
      paint(s, 'highway_minor', 'line-color', '#FAFAFA');
      paint(s, ['highway_major_subtle', 'highway_motorway_subtle'], 'line-color', 'rgba(255,255,255,0.9)');
      paint(s, ['boundary_2', 'boundary_3', 'boundary_disputed'], 'line-color', '#C8C8C8');
      quietText(s, l => /highway-name|waterway|water_name/.test(l.id), '#9A9A9A');
      quietText(s, l => /^label_|airport/.test(l.id), '#6E6E6E');
      hide(s, l => /shield/.test(l.id));
      return s;
    }
  },

  // C: current "cousj-light" token: Positron recoloured warm.
  C: {
    name: 'Current cousj-light (Positron warm)', base: 'positron',
    overlay: { route: '#232C69', casing: '#ffffff', mine: '#007A74', campus: '#232C69', pin: '#ffffff' },
    transform(s) {
      englishLabels(s);
      paint(s, 'background', 'background-color', '#F3F1EE');
      paint(s, 'park', 'fill-color', '#E7E9E1');
      paint(s, 'landcover_wood', 'fill-color', '#E3E6DC');
      paint(s, 'landuse_residential', 'fill-color', '#EFECE8');
      paint(s, 'building', 'fill-color', '#E9E5E0');
      paint(s, 'water', 'fill-color', '#C9D3E0');
      paint(s, 'waterway', 'line-color', '#C9D3E0');
      eachLayer(s, isRoadLine, l => {
        if (/rail/.test(l.id)) return;
        l.paint['line-color'] = isCasing(l) ? '#E2DCD4' : '#FFFFFF';
      });
      quietText(s, l => /highway-name/.test(l.id), '#8C8780');
      return s;
    }
  },

  // D: CoUSJ proposal between Google and Uber. Liberty structure (parks, water, POIs, street names)
  // with low saturation: soft green parks, clear blue water, white streets, pale warm arterials,
  // POI icons faded and only top-ranked POIs, our brand route on top.
  // Fri 2 Oct 2026 (S0-45, tokens v1.5): every base label passes 4.5:1 on land: POI text #6B6F78 (was #8E929A),
  // transit #5A718A (was #5E7690), water names #3D5975 (was #5A84AE) = color.map.base.poiLabel / poiTransitLabel /
  // waterLabel; the POI icons stay faded at icon-opacity 0.55.
  // Labels pass everywhere, Fri 2 Oct 2026 (S0-45 'pass everywhere', 07 OQ-UI-22 settled, tokens v1.6): POI text #61656D
  // (was #6B6F78), transit #52677E (was #5A718A), street names #525761 (was #565C66), water names #3D5975 unchanged:
  // every base label >= 4.5:1 on every fill it can sit on, the white halo not counted (07 §3.2.5).
  D: {
    name: 'CoUSJ proposal (Liberty, calmed)', base: 'liberty',
    overlay: { route: '#232C69', casing: '#ffffff', mine: '#007A74', campus: '#232C69', pin: '#ffffff' },
    transform(s) {
      englishLabels(s);
      hide(s, l => l.id === 'natural_earth' || l.id === 'building-3d' || l.id === 'road_area_pattern');
      paint(s, 'background', 'background-color', '#F4F3F0');
      paint(s, 'park', 'fill-color', '#DDEDD6');
      paint(s, 'park_outline', 'line-color', 'rgba(0,0,0,0)');
      paint(s, 'landcover_wood', 'fill-color', 'rgba(205,229,196,0.75)');
      paint(s, 'landcover_grass', 'fill-color', 'rgba(214,234,205,0.8)');
      paint(s, 'landuse_residential', 'fill-color', 'rgba(236,233,228,0.6)');
      paint(s, ['landuse_pitch', 'landuse_track'], 'fill-color', '#E2EBD9');
      paint(s, 'landuse_cemetery', 'fill-color', '#E1E8D9');
      paint(s, 'landuse_hospital', 'fill-color', '#F4E7E9');
      paint(s, 'landuse_school', 'fill-color', '#ECEDE3');
      paint(s, 'landcover_sand', 'fill-color', '#F3EEDB');
      paint(s, 'water', 'fill-color', '#AFD0EE');
      paint(s, ['waterway_river', 'waterway_other', 'waterway_tunnel'], 'line-color', '#AFD0EE');
      paint(s, 'building', 'fill-color', '#E8E5E0');
      eachLayer(s, isRoadLine, l => {
        const id = l.id;
        if (/rail/.test(id)) { l.paint['line-color'] = '#CFCFCF'; return; }
        const major = /motorway|trunk|primary|link/.test(id);
        const mid = /secondary|tertiary/.test(id);
        if (isCasing(l)) l.paint['line-color'] = major ? '#E3CF9F' : mid ? '#DCD6CC' : '#DEDBD6';
        else if (/path|pedestrian/.test(id)) return;
        else l.paint['line-color'] = major ? '#F8E8C0' : '#FFFFFF';
      });
      // labels: readable street names; POIs small, italic and grey, but >= 4.5:1 on every fill (S0-45, tokens v1.6)
      quietText(s, l => /highway-name/.test(l.id), '#525761', '#ffffff', 1.6);
      eachLayer(s, l => /^poi_/.test(l.id), l => {
        l.paint = l.paint || {};
        l.paint['icon-opacity'] = 0.55; l.paint['text-color'] = '#61656D';
        l.paint['text-halo-color'] = '#ffffff'; l.paint['text-halo-width'] = 1.2;
        if (l.layout) l.layout['text-size'] = 11;
        // English UI: drop POIs that only carry a non-Latin name (icon + unreadable label = noise)
        l.filter = l.filter ? ['all', l.filter, HAS_LATIN] : HAS_LATIN;
        // our campus marker names the campus: drop the base map's own school / college POI at a USJ campus
        if (l.id !== 'poi_transit') l.filter = ['all', l.filter, NOT_OUR_CAMPUS];
      });
      paint(s, 'poi_transit', 'text-color', '#52677E');
      hide(s, l => l.id === 'poi_r20');
      quietText(s, l => /water_name|waterway_line_label/.test(l.id), '#3D5975');
      return s;
    }
  },

  // DC = "D-contrast" (Fri 2 Oct 2026, section 2 review): style D with the three faded base-map label colours darkened to
  // tokens v1.3 color.map.baseHighContrast, for phones that ask for more contrast. Since S0-45 (the same day, tokens v1.5)
  // those darker colours are variant D's own, so DC is an alias of D, kept only so that older --job '{"variant":"DC"}'
  // commands still render (the same style as D).
  DC: {
    name: 'D-contrast (alias of D since S0-45)', base: 'liberty',
    overlay: { route: '#232C69', casing: '#ffffff', mine: '#007A74', campus: '#232C69', pin: '#ffffff' },
    transform(s) { return VARIANTS.D.transform(s); }
  }
};

export function buildStyle(variantId, baseStyle) {
  const v = VARIANTS[variantId];
  if (!v) throw new Error('unknown variant ' + variantId);
  const s = v.transform(structuredClone(baseStyle));
  s.name = 'CoUSJ map-lab ' + variantId + ' (' + v.name + ')';
  return s;
}
