// Placeholder so the B02c tests load and fail on their assertions; the next commit implements the check.
export interface Exception {
  package: string;
  licence: string;
  why: string;
  where: string;
  review: string;
}
export const licenceAllowed = (_licence: string, _osi: Set<string>, _shipped: boolean): boolean =>
  false;
export const checkLicences = (
  _packages: { name: string; versions: string[]; license: string }[],
  _shipped: Set<string>,
  _osi: Set<string>,
  _exceptions: Exception[],
): { findings: string[]; review: string[]; excepted: string[] } => ({
  findings: [],
  review: [],
  excepted: [],
});
export const checkExceptions = (_doc: unknown, _today: string): string[] => [];
export const osiIds = (_doc: unknown): string[] => [];
export const packagesFromPnpm = (
  _text: string,
): { name: string; versions: string[]; license: string }[] => [];
