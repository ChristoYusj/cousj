import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import { ROUTED, checkSources, imageRef, loadSources, type Sources } from './osrm.ts';

const sources: Sources = loadSources();

describe('the pins (tools/osrm/sources.json)', () => {
  it('pins the image by digest, the profile, both Geofabrik URLs and the golden routes', () => {
    expect(checkSources(JSON.parse(read('tools/osrm/sources.json')))).toEqual([]);
    expect(imageRef(sources)).toBe(
      'ghcr.io/project-osrm/osrm-backend:v26.11.0-debian@sha256:e1929ae2818226284d7ef007329098a30851c11528ab3712bc9c8d68da78278b',
    );
  });

  it('refuses an unpinned image, a plain-HTTP URL, a bad profile and an empty golden list', () => {
    const bad = {
      ...sources,
      osrm: {
        ...sources.osrm,
        digest: 'latest',
        version: 'v26 ; rm',
        image: 'ghcr.io/x y',
        profile: '/data/evil.lua',
      },
      osm: {
        ...sources.osm,
        url: 'http://download.geofabrik.de/asia/lebanon-latest.osm.pbf',
        md5: 'https://example.test/x.md5',
        maxBytes: 0,
      },
      maxSnapM: -1,
      golden: [],
    };
    expect(checkSources(bad)).toEqual([
      'osrm.image must be a plain registry path',
      'osrm.version must be a plain tag',
      'osrm.digest must be sha256:<64 hex>',
      'osrm.profile must be one of the image profiles (/opt/<name>.lua)',
      'osm.url must be an https URL',
      'osm.md5 must be the extract URL followed by .md5',
      'osm.maxBytes must be a positive whole number',
      'maxSnapM must be a positive whole number',
      'golden must list at least one route',
    ]);
  });

  it('refuses a malformed golden route and a document that is not an object', () => {
    expect(checkSources(null)).toEqual(['sources.json must be an object']);
    expect(checkSources({ osrm: 1 })).toEqual(['osrm must be an object', 'osm must be an object']);
    const bad = JSON.parse(JSON.stringify(sources)) as Record<string, unknown>;
    bad['golden'] = [
      { name: '', from: [35.6, 33.9], to: [35.5, 33.8], minM: 1, maxM: 2 },
      { name: 'b', from: [200, 33.9], to: [35.5], minM: 5, maxM: 2 },
      'c',
    ];
    expect(checkSources(bad)).toEqual([
      'golden[0].name must be a non-empty string',
      'golden[1].from must be [lon, lat] in range',
      'golden[1].to must be [lon, lat] in range',
      'golden[1] needs 0 < minM < maxM',
      'golden[2] must be an object',
    ]);
  });
});

describe('the server command (01 §9.1, 04 PV-2)', () => {
  it('serves MLD with request logging below INFO (an INFO log holds every URL, so every coordinate)', () => {
    expect(ROUTED).toEqual([
      'osrm-routed',
      '--algorithm',
      'mld',
      '--max-table-size',
      '100',
      '--max-viaroute-size',
      '10',
      '--verbosity',
      'WARNING',
      '/data/lebanon.osrm',
    ]);
  });
});
