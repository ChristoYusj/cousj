// A stub: the test-first commit. The real gate follows in the next commit.
export interface PriorJob {
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string;
}

export const editOnly = (_action: string, _baseChanged: boolean): boolean => false;

export function decide(_input: {
  draft: boolean;
  action: string;
  baseChanged: boolean;
  needs: Record<string, { result: string }>;
  prior: PriorJob[];
}): string[] {
  return [];
}
