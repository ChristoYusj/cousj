import { describe, expect, it } from 'vitest';
import { cmdArgs } from './windows.ts';

// B04d review: cmd.exe /s /c strips the first and last quote of the line, so a quoted path with a space
// broke, and Node's shell: true passes arguments unescaped (metacharacters ran as commands).
describe('cmdArgs: a .bat run through cmd.exe, with every word quoted (B04d review)', () => {
  it('quotes each word inside one outer pair of quotes, for windowsVerbatimArguments', () => {
    expect(cmdArgs('C:\\a b\\gradlew.bat', [':app:task', '--quiet'])).toEqual([
      '/d',
      '/s',
      '/c',
      '""C:\\a b\\gradlew.bat" ":app:task" "--quiet""',
    ]);
  });

  it('refuses a word with a quote or a percent sign, which cmd would still read', () => {
    expect(() => cmdArgs('run.bat', ['a"b'])).toThrow(/cannot quote/);
    expect(() => cmdArgs('C:\\%PATH%\\run.bat', [])).toThrow(/cannot quote/);
  });
});
