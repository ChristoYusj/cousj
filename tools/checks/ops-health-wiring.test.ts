// ops-health's wiring (design 01 §14.4, §14.5; B16a part 4): the function is served without the router's JWT
// check (it checks its own header token), and the local function environment lists the token by name. The
// compose environment, the release name in the host scripts and smoke.sh's check are a second PR (B16a part 4b).
import { describe, expect, it } from 'vitest';
import { read } from './lib/repo.ts';

describe('ops-health wiring', () => {
  it('is served without the router JWT check, like the other functions', () => {
    expect(read('supabase/config.toml')).toMatch(/\[functions\.ops-health\]\nverify_jwt = false\n/);
  });

  it('the local function environment lists the token by name only', () => {
    expect(read('supabase/functions/.env.example')).toMatch(/^OPS_HEALTH_TOKEN=$/m);
  });
});
