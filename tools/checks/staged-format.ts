// Stub: the real check comes in the next commit (tests first).
export interface StagedFile {
  path: string;
  text: string;
}

export function checkStagedFormat(_files: StagedFile[]): Promise<string[]> {
  return Promise.resolve([]);
}
