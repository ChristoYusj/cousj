// Placeholder so the B03a tests load and fail on their assertions; the next commit implements the check.
export const parseLock = (
  _text: string,
): { images: Map<string, { tag: string; digest: string }>; findings: string[] } => ({
  images: new Map(),
  findings: ['placeholder'],
});
export const parityFindings = (
  _services: string,
  _lock: ReturnType<typeof parseLock>,
): string[] => ['placeholder'];
