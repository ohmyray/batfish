import fs from 'node:fs';
import path from 'node:path';
import { Context, Service } from 'cordis';
import type { BatfishCordisContext } from '@israyyo/batfish-types';
import { loadDocumentationConfig } from './config.ts';
import { docsApiConfigSchema } from './config-schema.ts';
import { generateDocs, type GenerateDocsResult } from './generate.ts';

/** Configuration for the `docsApiPlugin` Cordis plugin. */
export interface DocsApiPluginOptions {
  /**
   * Repository root containing `docs/documentation.yml` and referenced source
   * files. Defaults to the Batfish project directory.
   */
  root?: string;
  /**
   * Path to the documentation table of contents, relative to `root` or
   * absolute. Defaults to `docs/documentation.yml`.
   */
  configPath?: string;
  /**
   * Fail instead of writing when generated pages are out of date. Useful for
   * CI and lint checks.
   */
  check?: boolean;
  /**
   * Watch `documentation.yml` and its source files, regenerating on changes.
   * Defaults to `true` for the `start` command and `false` otherwise.
   */
  watch?: boolean;
}

/** Payload emitted for each completed documentation generation pass. */
export interface DocsApiGeneratedEvent {
  /** Repository root used to resolve documentation.yml and source files. */
  root: string;
  /** Absolute path to the loaded documentation.yml file. */
  configPath: string;
  /** Whether any generated page was stale during this pass. */
  changed: boolean;
  /** Full result returned by `generateDocs()`. */
  result: GenerateDocsResult;
}

declare module 'cordis' {
  interface Context {
    batfishDocsApi: BatfishDocsApi;
  }

  interface Events {
    'batfish/docs-api/generated'(event: DocsApiGeneratedEvent): void;
  }
}

/**
 * Collect the documentation config and every source file referenced by it.
 *
 * @param root - Repository root used to resolve relative source paths.
 * @param configPath - Absolute path to `documentation.yml`.
 * @returns {string[]} Absolute file paths to watch.
 */
export function collectDocumentationFiles(
  root: string,
  configPath: string = path.join(root, 'docs/documentation.yml')
): string[] {
  const config = loadDocumentationConfig(configPath);
  const files = new Set<string>([configPath]);
  for (const page of config.toc) {
    for (const section of page.sections) {
      for (const source of section.sources) {
        files.add(path.resolve(root, source.file));
      }
    }
  }
  return Array.from(files);
}

/**
 * Batfish Cordis service that generates API reference Markdown from JSDoc.
 *
 * Registered as the `batfishDocsApi` service. It injects `batfishConfig` and
 * `batfishReporter`, validates its options through Cordis's Standard Schema
 * config support, generates docs after activation, and emits
 * `batfish/docs-api/generated` for every pass. In development (`start`
 * command), it watches the documentation config and source files and
 * regenerates on save.
 *
 * @example
 * ```ts
 * import { docsApiPlugin } from '@israyyo/batfish-plugin-docs-api';
 *
 * export default function config() {
 *   return {
 *     plugins: [
 *       {
 *         plugin: docsApiPlugin,
 *         config: {
 *           root: process.cwd()
 *         }
 *       }
 *     ]
 *   };
 * }
 * ```
 */
export class BatfishDocsApi extends Service {
  static inject = ['batfishConfig', 'batfishReporter'];
  static Config = docsApiConfigSchema;

  /** Validated plugin options. */
  readonly options: DocsApiPluginOptions;
  /** Absolute repository root used to resolve docs config and sources. */
  readonly root: string;
  /** Absolute path to `documentation.yml`. */
  readonly configPath: string;

  private readonly serviceContext: Context;
  private latestResult: GenerateDocsResult | undefined;
  private generationQueue: Promise<void> = Promise.resolve();
  private watchers: fs.FSWatcher[] = [];
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private pending = false;
  private stopped = false;

  constructor(ctx: Context, config: DocsApiPluginOptions = {}) {
    super(ctx, 'batfishDocsApi');
    this.serviceContext = ctx;
    this.options = config;
    const configService = (ctx as BatfishCordisContext).batfishConfig;
    this.root = path.resolve(config.root || configService.projectDirectory);
    this.configPath = path.resolve(
      this.root,
      config.configPath || 'docs/documentation.yml'
    );
  }

  /** Result of the most recent successful generation pass. */
  get lastResult(): GenerateDocsResult | undefined {
    return this.latestResult;
  }

  /**
   * Generate documentation pages now, validate `check` mode, and emit
   * `batfish/docs-api/generated`. Concurrent calls are serialized.
   */
  generate(): Promise<GenerateDocsResult> {
    const run = this.generationQueue.then(() => this.runGeneration());
    this.generationQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async [Service.init](): Promise<(() => void) | void> {
    const configService = (this.serviceContext as BatfishCordisContext)
      .batfishConfig;
    const command = configService.command;
    if (command === 'serve-static' || command === 'write-babelrc') return;

    await this.generate();

    const shouldWatch = this.options.watch ?? command === 'start';
    if (!shouldWatch) return;

    this.refreshWatchers();
    return () => this.stopWatching();
  }

  private async runGeneration(): Promise<GenerateDocsResult> {
    const result = generateDocs({
      root: this.root,
      configPath: this.configPath,
      check: this.options.check
    });
    if (this.options.check && result.stale.length > 0) {
      throw new Error(
        `${result.stale.join(
          ', '
        )} out of date. Run \`npm run build-docs\` and commit the result.`
      );
    }
    this.latestResult = result;
    this.serviceContext.emit('batfish/docs-api/generated', {
      root: this.root,
      configPath: this.configPath,
      changed: result.stale.length > 0,
      result
    } satisfies DocsApiGeneratedEvent);
    return result;
  }

  private async runWatchPass(): Promise<void> {
    if (this.running) {
      this.pending = true;
      return;
    }
    this.running = true;
    try {
      const result = await this.generate();
      if (result.stale.length > 0) {
        const reporter = (this.serviceContext as BatfishCordisContext)
          .batfishReporter;
        reporter.notify(
          `Regenerated API documentation (${result.stale.length} file${
            result.stale.length === 1 ? '' : 's'
          })`
        );
        this.serviceContext.emit('batfish/reload', { type: 'reload' });
      }
    } catch (error) {
      const reporter = (this.serviceContext as BatfishCordisContext)
        .batfishReporter;
      reporter.error(error);
    } finally {
      this.running = false;
      if (!this.stopped) this.refreshWatchers();
      if (this.pending) {
        this.pending = false;
        this.schedule();
      }
    }
  }

  private schedule(): void {
    if (this.stopped) return;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = undefined;
      void this.runWatchPass();
    }, 100);
  }

  private refreshWatchers(): void {
    if (this.stopped) return;
    let files: string[];
    try {
      files = collectDocumentationFiles(this.root, this.configPath);
    } catch {
      files = [this.configPath];
    }
    this.closeWatchers();
    for (const file of files) {
      if (!fs.existsSync(file)) continue;
      try {
        const watcher = fs.watch(file, { persistent: false }, () => {
          this.schedule();
        });
        watcher.on('error', () => {});
        this.watchers.push(watcher);
      } catch {
        // A file may disappear between the existence check and fs.watch.
      }
    }
  }

  private closeWatchers(): void {
    for (const watcher of this.watchers) {
      watcher.close();
    }
    this.watchers = [];
  }

  private stopWatching(): void {
    this.stopped = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = undefined;
    }
    this.closeWatchers();
  }
}

/** Cordis plugin alias for {@link BatfishDocsApi}. */
export const docsApiPlugin = BatfishDocsApi;

export default BatfishDocsApi;
