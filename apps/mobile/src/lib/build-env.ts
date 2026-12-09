// getEnv at boot (B08b; decisions log, B04b review round 1): the root layout reads the build's values once,
// with the env parser, before any screen. A bad or missing value is an answer, never a crash: the layout
// then shows M01's problem state. The answer holds no value of a bad build and the parser's error, which
// names the variables, is not kept, so nothing reaches the screen or a log.
import { getEnv, type AppEnv, type Env } from './env';

export type BuildEnv = { ok: true; appEnv: AppEnv; env: Env } | { ok: false };

/** `extra` is app.config.ts' `extra` (its `appEnv`, the build profile); `read` is getEnv but in tests. */
export function readBuildEnv(
  extra: Record<string, unknown> | undefined,
  read: (appEnv: AppEnv) => Env = getEnv,
): BuildEnv {
  const appEnv = extra?.['appEnv'] as AppEnv;
  try {
    return { ok: true, appEnv, env: read(appEnv) };
  } catch {
    return { ok: false };
  }
}
