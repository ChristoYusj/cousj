// The console's entry (design 06 §3.2): validate the build-time values, hand the style nonce to get-nonce,
// then mount the router. get_public_config() (06 §7.2, 01 class C4) is called here once the RPC and
// @cousj/api-client exist (B08). No error-tracking service is wired (B17).
import '@fontsource-variable/inter';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { parseConfig, readEnv } from './config';
import { consoleI18n } from './i18n';
import { applyStyleNonce } from './nonce';
import { createRoutes } from './router';

const config = parseConfig(readEnv());
applyStyleNonce(document);
const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root element');
createRoot(root).render(
  <StrictMode>
    <I18nextProvider i18n={consoleI18n}>
      <RouterProvider router={createBrowserRouter(createRoutes(config.appEnv))} />
    </I18nextProvider>
  </StrictMode>,
);
