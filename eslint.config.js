import { appRules, configFiles, ignores, nodeStrict } from '@cousj/config/eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(ignores, nodeStrict, configFiles, appRules);
