// The pins of the routing engine (B15; design 01 §9.1, 04 §3.1): tools/osrm/sources.json names the OSRM image by
// digest, the car profile, Geofabrik's Lebanon extract and its MD5 file, and the golden routes that a new graph
// must pass. The compose service `osrm` (infra/compose/docker-compose.cousj.yml) runs this same image with ROUTED;
// tools/osrm/compose.test.ts keeps the compose file, images.lock and this module equal.
import { read } from '../checks/lib/repo.ts';

export const SOURCES = 'tools/osrm/sources.json';

export interface Golden {
  name: string;
  from: [number, number];
  to: [number, number];
  minM: number;
  maxM: number;
}

export interface Sources {
  osrm: {
    image: string;
    version: string;
    digest: string;
    profile: string;
    licence: string;
    source: string;
  };
  osm: { url: string; md5: string; maxBytes: number; licence: string };
  maxSnapM: number;
  golden: Golden[];
}

/** The server's command, shared by the compose service and `--check` (01 §9.1). An INFO log writes every
 *  request URL, and so every coordinate (seen on v26.11.0, B15): WARNING keeps them out (04 PV-2). */
export const ROUTED: readonly string[] = [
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
];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) > 0;
const isPoint = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === 'number' &&
  typeof value[1] === 'number' &&
  Math.abs(value[0]) <= 180 &&
  Math.abs(value[1]) <= 90;

/** What is wrong with the pins; an empty list means every input is checked before it is used. */
export function checkSources(doc: unknown): string[] {
  if (!isObject(doc)) return ['sources.json must be an object'];
  const problems: string[] = [];
  for (const key of ['osrm', 'osm'])
    if (!isObject(doc[key])) problems.push(`${key} must be an object`);
  if (problems.length > 0) return problems;
  const osrm = doc['osrm'] as Record<string, unknown>;
  const osm = doc['osm'] as Record<string, unknown>;
  if (typeof osrm['image'] !== 'string' || !/^[a-z0-9.-]+(?:\/[a-z0-9._-]+)+$/.test(osrm['image']))
    problems.push('osrm.image must be a plain registry path');
  if (typeof osrm['version'] !== 'string' || !/^[\w][\w.-]*$/.test(osrm['version']))
    problems.push('osrm.version must be a plain tag');
  if (typeof osrm['digest'] !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(osrm['digest']))
    problems.push('osrm.digest must be sha256:<64 hex>');
  if (typeof osrm['profile'] !== 'string' || !/^\/opt\/[a-z]+\.lua$/.test(osrm['profile']))
    problems.push('osrm.profile must be one of the image profiles (/opt/<name>.lua)');
  const url = osm['url'];
  if (typeof url !== 'string' || !/^https:\/\/[\w.-]+\/[\w./-]+\.osm\.pbf$/.test(url))
    problems.push('osm.url must be an https URL');
  if (osm['md5'] !== `${String(url)}.md5`)
    problems.push('osm.md5 must be the extract URL followed by .md5');
  if (!isCount(osm['maxBytes'])) problems.push('osm.maxBytes must be a positive whole number');
  if (!isCount(doc['maxSnapM'])) problems.push('maxSnapM must be a positive whole number');
  const golden = doc['golden'];
  if (!Array.isArray(golden) || golden.length === 0)
    problems.push('golden must list at least one route');
  else
    golden.forEach((route: unknown, i) => {
      const at = `golden[${String(i)}]`;
      if (!isObject(route)) {
        problems.push(`${at} must be an object`);
        return;
      }
      if (typeof route['name'] !== 'string' || route['name'] === '')
        problems.push(`${at}.name must be a non-empty string`);
      if (!isPoint(route['from'])) problems.push(`${at}.from must be [lon, lat] in range`);
      if (!isPoint(route['to'])) problems.push(`${at}.to must be [lon, lat] in range`);
      const { minM, maxM } = route;
      if (!(isCount(minM) && isCount(maxM) && (minM as number) < (maxM as number)))
        problems.push(`${at} needs 0 < minM < maxM`);
    });
  return problems;
}

export function loadSources(): Sources {
  const doc: unknown = JSON.parse(read(SOURCES));
  const problems = checkSources(doc);
  if (problems.length > 0) throw new Error(`${SOURCES}: ${problems.join('; ')}`);
  return doc as Sources;
}

/** `<image>:<tag>@<digest>`, the line images.lock and the compose service carry. */
export function imageRef(sources: Sources): string {
  return `${sources.osrm.image}:${sources.osrm.version}@${sources.osrm.digest}`;
}
