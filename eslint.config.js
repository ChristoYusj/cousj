import {
  appRules,
  appTyped,
  appUiRails,
  configFiles,
  consoleRules,
  consoleTyped,
  ignores,
  nodeStrict,
} from '@cousj/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  ignores,
  nodeStrict,
  configFiles,
  appTyped,
  appRules,
  appUiRails,
  consoleTyped,
  consoleRules,
);
