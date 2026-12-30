import path from 'path';
import { Context, Service } from 'cordis';
import { loadSiteConfig } from '../../config/load-site-config';
import { isEmpty } from '../../shared/utils/helpers';
import type {
  BatfishCommand,
  BatfishConfig,
  BatfishConfigServiceOptions
} from '@israyyo/batfish-types';

export type { BatfishConfigServiceOptions };

export default class BatfishConfigService extends Service {
  readonly rawConfig: Record<string, any>;
  readonly projectDirectory: string;
  readonly command?: BatfishCommand | string;
  readonly config: BatfishConfig;

  constructor(ctx: Context, options: BatfishConfigServiceOptions = {}) {
    const rawConfig = options.rawConfig || {};
    const projectDirectory = options.projectDirectory || process.cwd();
    const config = loadSiteConfig(rawConfig, {
      projectDirectory,
      validationOptions: options.validationOptions
    });
    super(ctx, 'batfishConfig');
    this.rawConfig = rawConfig;
    this.projectDirectory = projectDirectory;
    this.command = options.command;
    this.config = config;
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

  get outputDirectory(): string {
    return this.config.outputDirectory;
  }

  get assetsDirectory(): string {
    return path.join(this.config.outputDirectory, this.config.publicAssetsPath);
  }

  get assetsConfig(): BatfishConfig {
    return Object.assign({}, this.config, {
      outputDirectory: this.assetsDirectory
    });
  }

  get stylesheetsIsEmpty(): boolean {
    return isEmpty(this.config.stylesheets);
  }

  get shouldInlineCss(): boolean {
    return (
      Boolean(this.config.production) &&
      Boolean(this.config.staticHtmlInlineDeferCss) &&
      !this.stylesheetsIsEmpty
    );
  }

  get shouldGenerateSitemap(): boolean {
    return Boolean(this.config.sitemap && this.config.siteOrigin);
  }
}
