// The `ui` barrel (07 §5): screens take every component from here, never from react-native-paper or the icon
// set (the lint rails of packages/config/eslint.js). The wrappers join it step by step in B05b.
export { AppIcon, type AppIconProps, type IconColour } from './AppIcon';
export { AppText, type AppTextProps, type TextRole } from './AppText';
export { IconTile, type IconTileProps } from './IconTile';
