// No JIT for zod (design 06 §6.2, R-7): zod 4 probes for eval with Function('') when it builds an object
// schema, unless jitless is already set. The console's CSP has no 'unsafe-eval', so the probe is a CSP
// violation even though zod catches it. The shared schemas are built when @cousj/api-client is imported, so
// this module is main.tsx's first import (console-e2e found the probe; B18b part 3).
import { z } from 'zod';

z.config({ jitless: true });
