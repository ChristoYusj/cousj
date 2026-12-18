// The host's public values (06 §7.2; B18c). This stub sets nothing: the console then uses the values its build
// carries (the local run, the tests). On a host, infra/scripts/deploy.sh replaces this file at every deploy with
// `window.__COUSJ_CONFIG__ = { apiUrl, publishableKey, appEnv, idpEndSessionUrls }`, public names of the host's
// environment file only. Never put a value here.
