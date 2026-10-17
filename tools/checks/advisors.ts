// Placeholder so the B03a tests load and fail on their assertions; the next commit implements the check.
export interface Lint {
  name: string;
  level: string;
  detail: string;
  cache_key: string;
}
export const advisorFindings = (
  _rows: Lint[],
  _allow: { name: string; cache_key: string; reason: string }[],
): string[] => ['placeholder'];
export const checkAllowList = (_doc: unknown): string[] => ['placeholder'];
