import {
  appRules,
  appTyped,
  appUiRails,
  configFiles,
  consoleRules,
  consoleScripts,
  consoleTestRules,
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
  consoleTestRules,
  consoleScripts,
);
