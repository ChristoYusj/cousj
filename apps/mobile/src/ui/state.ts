// The shared state values of the primitives (07 §3.8, §3.3): Paper's ripple at 12 % of the content colour,
// disabled content at 38 % (MD3), React Native's "no cap" for the OS text size, and the props that hide a
// node from the screen reader. Every file of src/ui takes them from here: none keeps its own copy
// (state.test.ts's rail; B05b part 5a).

/** The ripple's opacity over the content colour (07 §3.8). */
export const RIPPLE = 0.12;

/** MD3's disabled content opacity, 07 §3.8 "Disabled content 38 %". */
export const DISABLED = 0.38;

/** React Native's "no cap" for maxFontSizeMultiplier (07 §3.3). */
export const NO_CAP = 0;

/** A decorative node the screen reader skips, on both platforms. */
export const hiddenFromAccessibility = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** A node the screen reader reads, on both platforms. */
const readByAccessibility = {
  accessible: true,
  accessibilityElementsHidden: false,
  importantForAccessibility: 'yes',
} as const;

/** The props of a node that is hidden from the screen reader only while `hidden` is true. */
export function hiddenIf(hidden: boolean) {
  return hidden ? hiddenFromAccessibility : readByAccessibility;
}
