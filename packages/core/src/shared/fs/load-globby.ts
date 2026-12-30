import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
interface GlobbyOptions {
  cwd?: string;
  absolute?: boolean;
  ignore?: string[];
}

type Globby = (
  patterns: string | string[],
  options?: GlobbyOptions
) => Promise<string[]>;

// Keep globby out of the module graph unless the config actually contains
// globs or glob-backed ignore patterns.
export default function loadGlobby(): Globby {
  const module = require('globby');
  return module.default || module;
}
