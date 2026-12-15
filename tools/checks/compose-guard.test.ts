import { describe, expect, it } from 'vitest';
import {
  checkStack,
  fromLines,
  LOCK,
  lockLines,
  OVERRIDE,
  portBinding,
  services,
  UPSTREAM,
} from './compose-guard.ts';
import { read } from './lib/repo.ts';

const pin = (image: string): string => `${image}@sha256:${'a'.repeat(64)}`;

const upstream = services(`
services:
  api-gw:
    image: envoyproxy/envoy:v1
    ports:
      - \${API_GW_HTTP_PORT:-8000}:8000/tcp
  db:
    image: supabase/postgres:17
`);

describe('services (Compose merge tags kept)', () => {
  it('reads image, profiles, ports and whether the override replaces the ports', () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports: !override
      - 127.0.0.1:8000:8000
    depends_on: !reset {}
`);
    expect(ours.get('api-gw')).toEqual({
      image: pin('envoyproxy/envoy:v1'),
      profiles: ['core'],
      ports: ['127.0.0.1:8000:8000'],
      portsReplaced: true,
      volumes: [],
      hostPowers: [],
      capAdd: [],
    });
  });
});

describe('portBinding', () => {
  it.each([
    ['127.0.0.1:8000:8000', '127.0.0.1', '8000'],
    ['0.0.0.0:443:443', '0.0.0.0', '443'],
    ['8000:8000/tcp', '0.0.0.0', '8000'],
    ['5432', '0.0.0.0', '5432'],
  ])('%s binds %s, published %s', (spec, host, published) => {
    expect(portBinding(spec)).toEqual({ host, published });
  });
});

describe('fromLines', () => {
  it('lists every FROM image, stage names left out', () => {
    expect(fromLines('FROM a:1@sha256:x AS build\nRUN true\nfrom b:2\n')).toEqual([
      'a:1@sha256:x',
      'b:2',
    ]);
  });
});

describe('checkStack (01 §5.4.3, §5.4.4)', () => {
  const lock = new Set([pin('envoyproxy/envoy:v1'), pin('supabase/postgres:17'), pin('caddy:2')]);
  const good = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports: !override
      - 127.0.0.1:8000:8000
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
    volumes:
      - \${COUSJ_DATA_DIR:?}/db:/var/lib/postgresql/data:Z
  caddy:
    build: ../caddy
    profiles: [edge]
    ports:
      - 0.0.0.0:80:80
      - 0.0.0.0:443:443
    volumes:
      - ../caddy/Caddyfile.tmpl:/etc/caddy/Caddyfile:ro
`);
  const dockerfiles = new Map([['caddy', `FROM ${pin('caddy:2')}\n`]]);

  it('passes a stack that keeps every rule', () => {
    expect(checkStack(upstream, good, lock, dockerfiles)).toEqual([]);
  });

  it('refuses an upstream service the override leaves out, and one with no profile', () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    ports: !override
      - 127.0.0.1:8000:8000
`);
    expect(checkStack(upstream, ours, lock, new Map())).toEqual([
      'api-gw: no profile (01 §5.4.4)',
      `db: upstream service with no entry in ${OVERRIDE} (profile and pinned image)`,
    ]);
  });

  it('refuses an unknown profile, a tag-only image and an image missing from the lock', () => {
    const ours = services(`
services:
  api-gw:
    image: envoyproxy/envoy:v1
    profiles: [api]
    ports: !override
      - 127.0.0.1:8000:8000
  db:
    image: ${pin('supabase/postgres:18')}
    profiles: [core]
`);
    expect(checkStack(upstream, ours, lock, new Map())).toEqual([
      'api-gw: unknown profile "api"',
      'api-gw: image envoyproxy/envoy:v1 is not pinned by digest',
      `db: image ${pin('supabase/postgres:18')} is missing from ${LOCK}`,
    ]);
  });

  it("keeps upstream's public port when the override does not replace the list", () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports:
      - 127.0.0.1:8001:8001
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
`);
    expect(checkStack(upstream, ours, lock, new Map())).toEqual([
      'api-gw: port ${API_GW_HTTP_PORT:-8000}:8000/tcp is published beyond 127.0.0.1 (01 §5.4.3)',
    ]);
  });

  it('allows public ports to Caddy alone, and only 80 and 443', () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports: !override
      - 0.0.0.0:8000:8000
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
  caddy:
    build: ../caddy
    profiles: [edge]
    ports:
      - 0.0.0.0:443:443
      - 2019:2019
`);
    expect(checkStack(upstream, ours, lock, dockerfiles)).toEqual([
      'api-gw: port 0.0.0.0:8000:8000 is published beyond 127.0.0.1 (01 §5.4.3)',
      'caddy: port 2019:2019 is published beyond 127.0.0.1 (01 §5.4.3)',
    ]);
  });

  it('refuses an unpinned or unlocked FROM line and a missing Dockerfile', () => {
    const findings = (dockerfile: string | undefined): string[] =>
      checkStack(upstream, good, lock, new Map([['caddy', dockerfile]]));
    expect(findings('FROM caddy:2 AS build\n')).toEqual([
      'caddy: FROM caddy:2 is not pinned by digest',
    ]);
    expect(findings(`FROM ${pin('caddy:3')}\n`)).toEqual([
      `caddy: FROM ${pin('caddy:3')} is missing from ${LOCK}`,
    ]);
    expect(findings(undefined)).toEqual(['caddy: builds from ../caddy, which has no Dockerfile']);
  });

  it("refuses host-level powers: privileged, the host's namespaces, extra capabilities, the Docker socket", () => {
    const up = services(`
services:
  api-gw:
    image: envoyproxy/envoy:v1
    privileged: true
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
  db:
    image: supabase/postgres:17
`);
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    network_mode: host
    pid: host
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
    cap_add: [SYS_ADMIN]
    volumes:
      - \${DOCKER_SOCKET_LOCATION}:/var/run/docker.sock
  caddy:
    build: ../caddy
    profiles: [edge]
    cap_add: [NET_BIND_SERVICE]
`);
    expect(checkStack(up, ours, lock, dockerfiles)).toEqual([
      'api-gw: privileged: true gives the container the host (01 §5.4.3)',
      "api-gw: network_mode: host shares the host's namespace (01 §5.4.3)",
      "api-gw: pid: host shares the host's namespace (01 §5.4.3)",
      'api-gw: /var/run/docker.sock:/var/run/docker.sock:ro mounts the Docker socket (01 §5.4.3)',
      "db: cap_add SYS_ADMIN (only Caddy's NET_BIND_SERVICE is allowed)",
      'db: ${DOCKER_SOCKET_LOCATION}:/var/run/docker.sock mounts the Docker socket (01 §5.4.3)',
    ]);
  });

  it('refuses a UDP edge port and a long-syntax port, which the address rule cannot read', () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports: !override
      - target: 8000
        published: 8000
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
  caddy:
    build: ../caddy
    profiles: [edge]
    ports:
      - 0.0.0.0:443:443/udp
`);
    expect(checkStack(upstream, ours, lock, dockerfiles)).toEqual([
      'api-gw: port {"target":8000,"published":8000} is published beyond 127.0.0.1 (01 §5.4.3)',
      'caddy: port 0.0.0.0:443:443/udp is published beyond 127.0.0.1 (01 §5.4.3)',
    ]);
  });

  it('refuses a read-write mount of a release file', () => {
    const ours = services(`
services:
  api-gw:
    image: ${pin('envoyproxy/envoy:v1')}
    profiles: [core]
    ports: !override
      - 127.0.0.1:8000:8000
  db:
    image: ${pin('supabase/postgres:17')}
    profiles: [core]
    volumes:
      - ./volumes/db/data:/var/lib/postgresql/data:Z
`);
    expect(checkStack(upstream, ours, lock, new Map())).toEqual([
      'db: ./volumes/db/data:/var/lib/postgresql/data:Z mounts a release file read-write (state goes under COUSJ_DATA_DIR)',
    ]);
  });
});

describe('the repository stack (B16a)', () => {
  it('keeps every rule', () => {
    const override = services(read(OVERRIDE));
    const dockerfiles = new Map([['caddy', read('infra/caddy/Dockerfile')]]);
    expect(
      checkStack(services(read(UPSTREAM)), override, lockLines(read(LOCK)), dockerfiles),
    ).toEqual([]);
    expect([...override.keys()].filter((name) => override.get(name)?.build !== undefined)).toEqual([
      'caddy',
    ]);
  });

  it('gives idp-dev to Keycloak alone and keeps Studio and Supavisor out of core', () => {
    const override = services(read(OVERRIDE));
    const byProfile = (profile: string): string[] =>
      [...override]
        .filter(([, service]) => service.profiles.includes(profile))
        .map(([name]) => name);
    expect(byProfile('idp-dev')).toEqual(['keycloak']);
    expect(byProfile('studio')).toEqual(['studio']);
    expect(byProfile('pooler')).toEqual(['supavisor']);
    expect(byProfile('edge')).toEqual(['caddy']);
  });

  it("turns off the self-host router's JWT check only while every function opts out of it", () => {
    const sections = read('supabase/config.toml').split(/^(?=\[)/m);
    const functions = sections.filter((section) => section.startsWith('[functions.'));
    expect(functions.length).toBeGreaterThan(0);
    for (const section of functions) expect(section).toMatch(/^verify_jwt = false$/m);
    expect(read(OVERRIDE)).toContain("      VERIFY_JWT: 'false'");
  });
});
