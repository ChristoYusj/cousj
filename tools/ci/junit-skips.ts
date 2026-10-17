// The JUnit skip gate: stub until the tests are written.
export function skippedCases(_xml: string): string[] {
  return [];
}

export function expectedReports(_workspaces: { dir: string; hasTest: boolean }[]): string[] {
  return [];
}
