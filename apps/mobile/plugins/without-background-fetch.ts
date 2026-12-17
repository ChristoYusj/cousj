// expo-task-manager's own config plugin adds `fetch` to the iOS UIBackgroundModes, and native-guard allows no
// background mode in any profile (08 L-2, foreground only). The driver's live task runs through the task on
// Android only (ADR 0019), so this removes the entry again. It must be listed before the plugins it follows up:
// mods run last-registered first, so a mod registered earlier sees the others' changes.
import { type ConfigPlugin, withInfoPlist } from 'expo/config-plugins';

const withoutBackgroundFetch: ConfigPlugin = (config) =>
  withInfoPlist(config, (cfg) => {
    const modes = cfg.modResults['UIBackgroundModes'];
    if (Array.isArray(modes)) {
      const kept = modes.filter((mode) => mode !== 'fetch');
      if (kept.length > 0) cfg.modResults['UIBackgroundModes'] = kept;
      else delete cfg.modResults['UIBackgroundModes'];
    }
    return cfg;
  });

export default withoutBackgroundFetch;
