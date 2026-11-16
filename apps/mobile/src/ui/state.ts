// The shared state values of the display primitives (07 §3.8): Paper's ripple at 12 % of the content colour,
// disabled content at 38 % (MD3), the props that hide a decorative node from the screen reader, and
// React Native's "no cap" for the text size. Every primitive takes them from here; AppButton, RouteCard,
// ToggleChip, IconTile, AppTextField and AttestationItem kept their own copies until the retro review of
// #81 (B01b).

/** The ripple's opacity over the content colour (07 §3.8). */
export const RIPPLE = 0.12;

/** MD3's disabled content opacity, 07 §3.8 "Disabled content 38 %". */
export const DISABLED = 0.38;

/** React Native's "no cap" for maxFontSizeMultiplier: the OS text size grows the text freely (07 §3.3). */
export const NO_CAP = 0;

/** A decorative node the screen reader skips, on both platforms. */
export const hiddenFromAccessibility = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
