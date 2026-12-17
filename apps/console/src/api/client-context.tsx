// The console's client for the pages (design 06 §3.1): main.tsx builds one ConsoleClient and hands it down
// through this provider, so a page calls the server only through it (09 §2.6) and never builds its own.
import { createContext, useContext, type ReactNode } from 'react';
import type { ConsoleClient } from './client';

const ClientContext = createContext<ConsoleClient | null>(null);

export function ConsoleClientProvider({
  client,
  children,
}: {
  client: ConsoleClient;
  children: ReactNode;
}) {
  return <ClientContext.Provider value={client}>{children}</ClientContext.Provider>;
}

/** The console's client; a page outside the provider is a bug, so this throws. */
export function useConsoleClient(): ConsoleClient {
  const client = useContext(ClientContext);
  if (client === null) throw new Error('useConsoleClient needs a ConsoleClientProvider above it');
  return client;
}
