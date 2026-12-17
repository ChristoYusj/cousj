// The console's routes (design 06 §1.3, §3.1): a data router with one lazy chunk per page. A page joins
// only once its build step has merged; until then every path but the shell's own shows "Page not found".
import type { RouteObject } from 'react-router';
import { Shell } from './components/Shell';
import type { AppEnv } from './config';

/** Nothing yet: the Overview (C02) is the index once its step has merged. */
function Empty() {
  return null;
}

export function createRoutes(appEnv: AppEnv): RouteObject[] {
  return [
    {
      path: '/',
      element: <Shell appEnv={appEnv} />,
      HydrateFallback: Empty,
      children: [
        { index: true, Component: Empty },
        {
          path: 'reports',
          lazy: async () => ({
            Component: (await import('./pages/reports/ReportsPage')).ReportsPage,
          }),
        },
        {
          path: 'contests/:id',
          lazy: async () => ({
            Component: (await import('./pages/contests/ContestDetailPage')).ContestDetailPage,
          }),
        },
        {
          path: 'contests',
          lazy: async () => ({
            Component: (await import('./pages/contests/ContestsPage')).ContestsPage,
          }),
        },
        {
          path: '*',
          lazy: async () => ({
            Component: (await import('./pages/not-found/NotFoundPage')).NotFoundPage,
          }),
        },
      ],
    },
  ];
}
