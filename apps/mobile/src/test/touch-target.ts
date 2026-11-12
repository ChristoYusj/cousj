// The 48 dp touch-target check (07 §3.4 `size.touch.min`, 09 §4.12; B05b part 3): a control's target is the
// box it fills, read from the styles Jest can see (there is no layout under Jest). The size of a box is its
// minHeight or height (and minWidth or width) when written as a number; the target is the largest box among
// the control, what it holds, and the parents it alone fills, plus the control's own hitSlop.
import { tokens } from '@cousj/design-tokens';
import { StyleSheet, type Insets, type ViewStyle } from 'react-native';
import type { TestInstance } from 'test-renderer';

export interface TargetSize {
  height: number;
  width: number;
}

function boxOf(node: TestInstance): TargetSize {
  const style: ViewStyle = StyleSheet.flatten(node.props['style'] as ViewStyle | undefined) ?? {};
  const size = (...values: unknown[]) =>
    Math.max(0, ...values.filter((value): value is number => typeof value === 'number'));
  return {
    height: size(style.minHeight, style.height),
    width: size(style.minWidth, style.width),
  };
}

// A control whose own style fixes a height (or a width) is that size on that axis: a child larger than it
// overflows and is not part of the target. A minimum alone does not fix the size, so a child can still grow it.
function fixedAxes(node: TestInstance): { height: boolean; width: boolean } {
  const style: ViewStyle = StyleSheet.flatten(node.props['style'] as ViewStyle | undefined) ?? {};
  return { height: typeof style.height === 'number', width: typeof style.width === 'number' };
}

function slopOf(node: TestInstance): TargetSize {
  const slop = node.props['hitSlop'] as Insets | number | null | undefined;
  if (typeof slop === 'number') return { height: 2 * slop, width: 2 * slop };
  if (slop === null || slop === undefined) return { height: 0, width: 0 };
  return {
    height: (slop.top ?? 0) + (slop.bottom ?? 0),
    width: (slop.left ?? 0) + (slop.right ?? 0),
  };
}

/** The touch target of a control, in dp. */
export function touchTarget(control: TestInstance): TargetSize {
  const boxes: TestInstance[] = [control, ...control.queryAll(() => true)];
  // A parent with this one child is the same box: Paper's IconButton sizes the Surface around its ripple.
  // The climb stops at a node with a size of its own, which need not fill its parent (a 20 dp control
  // centred in a 48 dp box is 20 dp).
  for (let node = control; node.parent !== null && node.parent.children.length === 1;) {
    const own = boxOf(node);
    if (own.height > 0 || own.width > 0) break;
    node = node.parent;
    boxes.push(node);
  }
  const box = boxes.map(boxOf).reduce(
    (largest, next) => ({
      height: Math.max(largest.height, next.height),
      width: Math.max(largest.width, next.width),
    }),
    { height: 0, width: 0 },
  );
  const fixed = fixedAxes(control);
  const own = boxOf(control);
  const slop = slopOf(control);
  return {
    height: (fixed.height ? own.height : box.height) + slop.height,
    width: (fixed.width ? own.width : box.width) + slop.width,
  };
}

/** Fails unless the control's target is at least `min` dp each way (48 by default, `size.touchMin`). */
export function expectTouchTarget(control: TestInstance, min: number = tokens.size.touchMin): void {
  const size = touchTarget(control);
  expect({ height: size.height >= min, width: size.width >= min, size }).toEqual({
    height: true,
    width: true,
    size,
  });
}
