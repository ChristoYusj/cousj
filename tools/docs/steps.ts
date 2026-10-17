// Stub: the generator comes in the next commit (tests first).
export interface Step {
  id: string;
  title: string;
  phase: string;
  gate: string;
}

export interface StepStatus {
  version: 1;
  split?: Record<string, { id: string; title: string }[]>;
  steps?: Record<string, { status?: string; pr?: number; notes?: string }>;
}

export function parseSteps(_text: string): Step[] {
  return [];
}

export function renderSteps(_steps: Step[], _status: StepStatus): string {
  return '';
}
