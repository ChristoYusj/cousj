// A bundled picture, as Metro gives it to an import: the asset's number, which Image's `source` takes.
declare module '*.png' {
  const source: number;
  export default source;
}
