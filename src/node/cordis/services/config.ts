'use strict';

import path from 'path';
import { Context, Service } from 'cordis';
import validateConfig from '../../validate-config';
import { isEmpty } from '../../utils';

export interface BatfishConfigServiceOptions {
  rawConfig?: any;
  projectDirectory?: string;
  validationOptions?: BatfishOptions;
}

export default class BatfishConfigService extends Service {
  readonly rawConfig: any;
  readonly projectDirectory: string;
  readonly config: BatfishConfig;

  constructor(ctx: Context, options: BatfishConfigServiceOptions = {}) {
    const rawConfig = options.rawConfig || {};
    const projectDirectory = options.projectDirectory || process.cwd();
    const config = options.validationOptions
      ? validateConfig(rawConfig, projectDirectory, options.validationOptions)
      : validateConfig(rawConfig, projectDirectory);
    super(ctx, 'batfishConfig');
    this.rawConfig = rawConfig;
    this.projectDirectory = projectDirectory;
    this.config = config;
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
