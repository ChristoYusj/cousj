// Running a .bat file through cmd.exe safely (B04d review). cmd /s /c strips the first and the last quote of
// what follows it, so the whole line goes in one outer pair of quotes with every word quoted inside, and
// is passed with windowsVerbatimArguments: true (Node adds no quoting of its own). Inside quotes cmd still
// reads % and ", so a word that holds either is refused.

/** The arguments for cmd.exe that run `file` with `args`, each word quoted. */
export function cmdArgs(file: string, args: string[]): string[] {
  const words = [file, ...args];
  const unsafe = words.find((word) => /["%]/.test(word));
  if (unsafe !== undefined) {
    throw new Error(`cmdArgs: cannot quote ${unsafe} for cmd.exe (it holds " or %)`);
  }
  return ['/d', '/s', '/c', `"${words.map((word) => `"${word}"`).join(' ')}"`];
}
