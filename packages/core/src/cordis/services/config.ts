import fs from 'fs';
import path from 'path';
import { Context, Service } from 'cordis';
import { loadSiteConfig } from '../../config/load-site-config';
import {
  getDefaultCacheDir,
  getDefaultOutDir
} from '../../config/default-directories';
import { isEmpty } from '../../shared/utils/helpers';
import { hasVueSfcStylesheets } from '../../build/css/vue-sfc-styles';
import {
  computeEnvFingerprint,
  getEnvModeForCommand,
  setConfigEnvFingerprint
} from '../../config/env-fingerprint';
import type {
  BatfishCommand,
  BatfishConfig,
  BatfishConfigServiceOptions
} from '@israyyo/batfish-types';

export type { BatfishConfigServiceOptions };

function isolateDevWorkspace(
  config: BatfishConfig,
  rawConfig: Record<string, any>,
  projectDirectory: string,
  command?: BatfishCommand | string
): void {
  if (command !== 'start') return;
  const defaultOutDir = getDefaultOutDir(projectDirectory);
  const defaultCacheDir = getDefaultCacheDir(projectDirectory);
  const usingDefaultOutDir =
    rawConfig.outDir === undefined &&
    typeof config.outDir === 'string' &&
    path.resolve(config.outDir) === path.resolve(defaultOutDir);
  const usingDefaultCacheDir =
    rawConfig.cacheDir === undefined &&
    typeof config.cacheDir === 'string' &&
    path.resolve(config.cacheDir) === path.resolve(defaultCacheDir);
  if (!usingDefaultOutDir && !usingDefaultCacheDir) return;

  const baseCacheDir =
    typeof config.cacheDir === 'string' ? config.cacheDir : defaultCacheDir;
  const devRoot = path.join(baseCacheDir, 'dev');
  if (usingDefaultCacheDir) {
    config.cacheDir = path.join(devRoot, 'cache');
  }
  if (usingDefaultOutDir) {
    config.outDir = path.join(devRoot, 'site');
  }
  fs.mkdirSync(config.cacheDir, { recursive: true });
}

export default class BatfishConfigService extends Service {
  readonly rawConfig: Record<string, any>;
  readonly projectDirectory: string;
  readonly command?: BatfishCommand | string;
  readonly config: BatfishConfig;
  /** Fingerprint of the effective env files used by this command. */
  readonly envFingerprint: string;

  constructor(ctx: Context, options: BatfishConfigServiceOptions = {}) {
    const rawConfig = options.rawConfig || {};
    const projectDirectory = options.projectDirectory || process.cwd();
    const config = loadSiteConfig(rawConfig, {
      projectDirectory,
      validationOptions: options.validationOptions
    });
    isolateDevWorkspace(config, rawConfig, projectDirectory, options.command);
    const envFingerprint = computeEnvFingerprint(
      projectDirectory,
      getEnvModeForCommand(options.command)
    );
    setConfigEnvFingerprint(config, envFingerprint);
    super(ctx, 'batfishConfig');
    this.rawConfig = rawConfig;
    this.projectDirectory = projectDirectory;
    this.command = options.command;
    this.config = config;
    this.envFingerprint = envFingerprint;
  }

  get siteConfig(): BatfishConfig {
    return this.config;
  }

  load(rawConfig: any, options?: any): BatfishConfig {
    return loadSiteConfig(rawConfig, {
      projectDirectory: options?.projectDirectory || this.projectDirectory,
      validationOptions: options?.validationOptions
    });
  }

  get<T = any>(keyPath: string): T {
    const parts = keyPath
      .replace(/\[(['"]?)([^\]]+)\1\]/g, '.$2')
      .split('.')
      .filter(Boolean);
    let current: any = this.config;
    for (const part of parts) {
      current = current == null ? undefined : current[part];
    }
    return current as T;
  }

  get outDir(): string {
    return this.config.outDir;
  }

  get assetsDirectory(): string {
    return path.join(this.config.outDir, this.config.assetsDir);
  }

  get assetsConfig(): BatfishConfig {
    const config = Object.assign({}, this.config, {
      outDir: this.assetsDirectory
    });
    return setConfigEnvFingerprint(config, this.envFingerprint);
  }

  get stylesheetsIsEmpty(): boolean {
    return isEmpty(this.config.styles) && !hasVueSfcStylesheets(this.config);
  }

  get shouldInlineCss(): boolean {
    return (
      Boolean(this.config.production) &&
      Boolean(this.config.inlineCss) &&
      !this.stylesheetsIsEmpty
    );
  }

  get shouldGenerateSitemap(): boolean {
    return Boolean(this.config.sitemap && this.config.origin);
  }
}
