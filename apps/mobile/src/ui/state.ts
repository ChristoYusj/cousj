// The shared state values of the display primitives (07 §3.8): Paper's ripple at 12 % of the content colour,
// disabled content at 38 % (MD3), and the props that hide a decorative node from the screen reader.
// Card and ListRow use them; AppButton, RouteCard, ToggleChip and IconTile still keep their own copies
// (a follow-up, B05b pass 2).

/** The ripple's opacity over the content colour (07 §3.8). */
export const RIPPLE = 0.12;

/** MD3's disabled content opacity, 07 §3.8 "Disabled content 38 %". */
export const DISABLED = 0.38;

/** A decorative node the screen reader skips, on both platforms. */
export const hiddenFromAccessibility = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
