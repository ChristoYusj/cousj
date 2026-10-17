// Stub: the generator comes in the next commit (tests first).
export interface Feature {
  id: string;
  slug: string;
  title: string;
  group: string;
  actors: string[];
  steps: string[];
  screens: string[];
  console: string[];
  settings: string[];
  notifications: string[];
  flows: string[];
  rcm: string[];
  status: string;
}

export const HAND_SECTIONS = [
  'preconditions',
  'flows',
  'rules',
  'states',
  'permissions',
  'data',
  'errors',
] as const;

export function cardPath(_feature: Feature): string {
  return '';
}

export function renderCard(_feature: Feature, _existing?: string): string {
  return '';
}
