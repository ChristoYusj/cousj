// The routing service as wired (B15; design 01 §5.4.4, §9.1; 04 §3.1, PV-2): the compose service runs the
// pinned image of tools/osrm/sources.json, serves only the graph, publishes no port and logs no request; the
// functions reach it by name.
import { read } from '../checks/lib/repo.ts';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ROUTED, imageRef, loadSources } from './osrm.ts';

const sources = loadSources();

interface Service {
  image?: string;
  profiles?: string[];
  command?: string[];
  ports?: unknown;
  expose?: unknown;
  volumes?: string[];
  environment?: Record<string, string>;
  user?: string;
  read_only?: boolean;
  cap_drop?: string[];
  security_opt?: string[];
  mem_limit?: string;
  healthcheck?: { test?: string[] };
  network_mode?: string;
}
const compose = parse(read('infra/compose/docker-compose.cousj.yml'), { logLevel: 'error' }) as {
  services: Record<string, Service>;
};
const osrm = compose.services['osrm'] ?? {};

describe('the osrm compose service (01 §5.4.4, 04 §3.1)', () => {
  it('runs the image the data build used, listed in images.lock', () => {
    expect(osrm.image).toBe(imageRef(sources));
    expect(read('infra/compose/images.lock').split('\n')).toContain(imageRef(sources));
  });

  it('is in the routing profile', () => {
    expect(osrm.profiles).toEqual(['routing']);
  });

  it('serves the graph with request logging below INFO, so no coordinate reaches its log (PV-2)', () => {
    expect(osrm.command).toEqual(ROUTED);
    expect(ROUTED[ROUTED.indexOf('--verbosity') + 1]).toMatch(/^(?:WARNING|ERROR|NONE)$/);
  });

  it('publishes no port: only the functions reach it, on the Docker network', () => {
    expect(osrm.ports).toBeUndefined();
    expect(osrm.network_mode).toBeUndefined();
  });

  it('reads the current graph read-only from the host state folder, and nothing else', () => {
    expect(osrm.volumes).toEqual(['${COUSJ_DATA_DIR:?}/osrm/current:/data:ro,z']);
  });

  it('runs unprivileged, on a read-only root, within 04 §3.1 budget of 1.5 GB', () => {
    expect(osrm.user).toBe('65534:65534');
    expect(osrm.read_only).toBe(true);
    expect(osrm.cap_drop).toEqual(['ALL']);
    expect(osrm.security_opt).toEqual(['no-new-privileges:true']);
    expect(osrm.mem_limit).toBe('1536m');
    expect(osrm.healthcheck?.test?.join(' ')).toContain('/dev/tcp/127.0.0.1/5000');
  });

  it("gives the functions OSRM's internal origin as OSRM_URL (trip-quote's setting)", () => {
    expect(compose.services['functions']?.environment?.['OSRM_URL']).toBe('http://osrm:5000');
  });
});
