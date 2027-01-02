import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Env files loaded for a command, in increasing order of precedence.
 * The order matches Bun's automatic `.env` loading so CLI behavior is the
 * same whether Batfish is started with Node.js or Bun.
 */
export function getEnvFileNames(mode = 'development'): string[] {
  const names = ['.env'];
  if (mode) names.push(`.env.${mode}`);
  names.push('.env.local');
  if (mode) names.push(`.env.${mode}.local`);
  return names;
}

/**
 * Read and merge the project's env files without touching `process.env`.
 */
export function readEnvFiles(
  projectDirectory: string,
  mode = 'development'
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const filename of getEnvFileNames(mode)) {
    const filePath = path.join(projectDirectory, filename);
    let content: string;
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error: any) {
      if (
        error &&
        (error.code === 'ENOENT' ||
          error.code === 'EISDIR' ||
          error.code === 'ENOTDIR')
      ) {
        continue;
      }
      throw error;
    }
    let parsed: Record<string, string | undefined>;
    try {
      parsed = parseEnv(content.replace(/^\uFEFF/, ''));
    } catch (error: any) {
      throw new Error(
        `Failed to parse env file ${filePath}: ${
          error && error.message ? error.message : String(error)
        }`
      );
    }
    for (const [key, value] of Object.entries(parsed)) {
      if (value !== undefined) {
        result[key] = value;
      }
    }
  }
  return result;
}

export interface LoadEnvFilesOptions {
  /** Command mode used to select `.env.<mode>` files. */
  mode?: string;
  /** Environment object to populate. Defaults to `process.env`. */
  env?: NodeJS.ProcessEnv;
}

/**
 * Load env files into `env`, preserving variables that are already set in the
 * process environment (which take precedence over file values).
 */
export function loadEnvFiles(
  projectDirectory: string,
  options: LoadEnvFilesOptions = {}
): Record<string, string> {
  const env = options.env || process.env;
  const fileEnv = readEnvFiles(projectDirectory, options.mode);
  for (const [key, value] of Object.entries(fileEnv)) {
    if (env[key] === undefined) {
      env[key] = value;
    }
  }
  return fileEnv;
}
