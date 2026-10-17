// Design 09 §2.6: Prettier 3 for TS, JSON, YAML and Markdown.
/** @type {import("prettier").Config} */
const config = {
  printWidth: 100,
  singleQuote: true,
  trailingComma: 'all',
  endOfLine: 'lf',
};

export default config;
