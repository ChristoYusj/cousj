// The CI tool installer (design 09 §5.11): stub until the tests are written.
export interface Asset {
  url: string;
  sha256: string;
  archive: string;
  bin: string;
}

export function checkVersions(_doc: unknown): string[] {
  return [];
}

export function selectAsset(_doc: unknown, _name: string, _platform: string): Asset | undefined {
  return undefined;
}

export function sha256Hex(_bytes: Uint8Array): string {
  return '';
}

export function toolVersion(_name: string): string {
  return '';
}
