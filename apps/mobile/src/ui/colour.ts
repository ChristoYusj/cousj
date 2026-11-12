// A theme colour at an opacity, for the state layers Paper draws from a content colour (07 §3.8: the ripple
// at 12 %, as Paper's Button computes it with the `color` package, which is Paper's dependency, not ours).
export function withAlpha(colour: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)?.[1];
  if (hex === undefined) return colour;
  const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `rgba(${String(channel(0))},${String(channel(2))},${String(channel(4))},${String(alpha)})`;
}
