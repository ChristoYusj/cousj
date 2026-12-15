import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './zod-jitless';

describe('zod-jitless', () => {
  it('turns zod JIT off', () => {
    expect(z.config().jitless).toBe(true);
  });

  it('is the first import of main.tsx, before any module that builds a schema (06 R-7)', () => {
    const main = readFileSync(join(__dirname, 'main.tsx'), 'utf8');
    const first = /^import\s+[^;]*;/m.exec(main)?.[0];
    expect(first).toBe("import './zod-jitless';");
  });
});
