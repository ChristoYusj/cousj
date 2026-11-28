// Not built yet (B33, the failing tests first).
import type { RequestsState } from '../types';

export interface RequestsScreenProps {
  state: RequestsState;
  onOpen: (id: string) => void;
  onWithdraw: (id: string) => void;
  onRemoveRideRequest: (id: string) => void;
  onFindRide: () => void;
  onRetry: () => void;
  busyId?: string;
}

export function RequestsScreen(_props: RequestsScreenProps) {
  return null;
}
