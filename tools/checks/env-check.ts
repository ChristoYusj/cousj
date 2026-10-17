// Stub: the real check comes in the next commit (tests first, design 01 §6.5).
export interface SourceFile {
  path: string;
  text: string;
}

export function parseEnvNames(_text: string): string[] {
  return [];
}

export function checkPublicNames(_file: string, _names: string[]): string[] {
  return [];
}

export function checkLegacyKeyUse(_files: SourceFile[]): string[] {
  return [];
}

export function checkUsage(
  _file: string,
  _declared: string[],
  _used: string[],
  _consumerExists: boolean,
): string[] {
  return [];
}

export function checkGitignore(_text: string): string[] {
  return [];
}
