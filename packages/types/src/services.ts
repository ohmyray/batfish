import type { Context, Component, FiberState } from 'cordis';
import type {
  BatfishCordisEventSignatures,
  BatfishEventArgs,
  BatfishEventHandler,
  BatfishProgress
} from './events';
import type { BatfishCommand } from './enums';
import type { BatfishPageData } from './pages';
import type { BatfishCompilerStats } from './compiler';
import type {
  BatfishConfig,
  BatfishFramework,
  BatfishAppOptions,
  BatfishOptions,
  BatfishWatcherOptions,
  BatfishWriteBabelrcOptions,
  BatfishCordisPlugin,
  BatfishPluginEntry,
  BatfishDevCompileError,
  BatfishDevServer,
  BatfishReloadEvent
} from './config';
import type { Server as HttpServer } from 'http';

/** Minimal EventEmitter contract used by the public Node API. */
export interface BatfishEventEmitter {
  on(event: string, listener: (...args: any[]) => void): this;
  once(event: string, listener: (...args: any[]) => void): this;
  emit(event: string, ...args: any[]): boolean;
  removeListener(event: string, listener: (...args: any[]) => void): this;
}

/** EventEmitter returned by command helpers, linked to its Cordis app. */
export interface BatfishCommandEmitter extends BatfishEventEmitter {
  /** Cordis application backing the command, when created successfully. */
  app?: BatfishApp;
  /** Convenience alias for `app.ctx`. */
  ctx?: BatfishCordisContext;
  /** Convenience alias for `app.dispose()`. */
  dispose?(): Promise<void>;
}

/** Contract for the validated configuration service (`batfishConfig`). */
export interface BatfishConfigServiceContract {
  readonly rawConfig: Record<string, any>;
  readonly projectDirectory: string;
  readonly command?: BatfishCommand | string;
  readonly config: BatfishConfig;
  readonly siteConfig: BatfishConfig;
  load(rawConfig: any, options?: any): BatfishConfig;
  get<T = any>(path: string): T;
  readonly outDir: string;
  readonly assetsDirectory: string;
  readonly assetsConfig: BatfishConfig;
  readonly stylesheetsIsEmpty: boolean;
  readonly shouldInlineCss: boolean;
  readonly shouldGenerateSitemap: boolean;
}

/** Contract for the event/progress reporting service (`batfishReporter`). */
export interface BatfishReporterContract {
  notify(message: string): void;
  notifyAll(...messages: string[]): void;
  progress(update: BatfishProgress): void;
  progressAt(percent: number, label: string, done?: boolean): void;
  error(error: unknown): void;
  done(): void;
}

/** Contract for output and temporary-directory cleanup (`batfishWorkspace`). */
export interface BatfishWorkspaceContract {
  clearOutput(config: BatfishConfig): Promise<void>;
  cleanUpTempFiles(config: BatfishConfig): Promise<void>;
}

/** Contract for framework compiler dependency resolution (`batfishFramework`). */
export interface BatfishFrameworkContract {
  /** Active rendering framework. */
  readonly framework: BatfishFramework;
  /** True when `framework` is `'vue'`. */
  readonly isVueFramework: boolean;
  /** True when Vue single-file components are compiled (Vue framework or islands). */
  readonly usesVueCompiler: boolean;
  /** Resolve `rspack-vue-loader` (or legacy `vue-loader`) from the project. */
  resolveVueLoader(): string;
  /** Load the `VueLoaderPlugin` constructor from the resolved Vue loader. */
  loadVueLoaderPlugin(): any;
  /** Resolve `vue-style-loader` from the project. */
  resolveVueStyleLoader(): string;
  /** Resolve `css-loader` from the project. */
  resolveCssLoader(): string;
  /** Resolve `@vue/babel-plugin-jsx` from the project. */
  resolveVueBabelJsxPlugin(): string;
  /** Resolve `markdown-it` from the project. */
  resolveVueMarkdownIt(): string;
  /** Resolve `@babel/preset-react` from the project. */
  resolveReactBabelPreset(): string;
  /** Resolve `@babel/plugin-transform-react-jsx-source` from the project. */
  resolveReactJsxSourcePlugin(): string;
  /** Resolve `@babel/plugin-transform-react-jsx-self` from the project. */
  resolveReactJsxSelfPlugin(): string;
  /** Resolve `babel-plugin-transform-react-remove-prop-types` from the project. */
  resolveReactPropTypesPlugin(): string;
  /** Resolve `@mapbox/babel-plugin-transform-jsxtreme-markdown` from the project. */
  resolveJsxtremeBabelPlugin(): string;
  /** Resolve `@mapbox/jsxtreme-markdown-loader` from the project. */
  resolveJsxtremeMarkdownLoader(): string;
  /**
   * True when React Fast Refresh can run: React >= 16.9 is in use and
   * `@rspack/plugin-react-refresh` plus `react-refresh` are installed.
   */
  supportsReactRefresh(): boolean;
  /** Resolve `@rspack/plugin-react-refresh` from the project. */
  resolveReactRefreshPlugin(): string;
  /** Resolve `react-refresh/babel` from the project. */
  resolveReactRefreshBabelPlugin(): string;
  /** Directories contributing loader resolution for the active framework. */
  getLoaderSearchDirectories(): string[];
  /**
   * Fingerprint of the resolved framework compiler packages (package metadata
   * and entry files), used to invalidate persistent and HTML caches when
   * optional compiler dependencies change version without a Batfish release.
   */
  getCacheFingerprint(): string;
}

/** Contract for lazily loaded Rspack configuration and compilation (`batfishWebpack`). */
export interface BatfishWebpackContract {
  createClientConfig(config: BatfishConfig, options?: any): Promise<any>;
  createStaticConfig(config: BatfishConfig): Promise<any>;
  compile(config: BatfishConfig): Promise<BatfishCompilerStats>;
  writeStats(outDir: string, stats: any): Promise<void>;
}

/** Contract for CSS compilation and watching (`batfishStylesheets`). */
export interface BatfishStylesheetsContract {
  compile(
    config: BatfishConfig,
    outDir?: string,
    cache?: Map<string, any>
  ): Promise<string | undefined>;
  watch(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined>;
}

/** Contract for copying and watching non-page files (`batfishAssets`). */
export interface BatfishRegisterCompiledAssetsOptions {
  outDir: string;
  assetsDirectory: string;
  cssFilename?: string;
}

export interface BatfishAssetsContract {
  copy(config: BatfishConfig): Promise<void>;
  watch(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined>;
  /** Scan compiled asset files and register them as client/stylesheet assets. */
  registerCompiledAssets(options: BatfishRegisterCompiledAssetsOptions): void;
}

/** A rendered page recorded by the static HTML build. */
export interface BatfishRenderedPage {
  routePath: string;
  cacheKey?: string;
  filePath: string;
}

/** Result returned by the static HTML renderer when metadata is available. */
export interface BatfishHtmlBuildResult {
  totalPages?: number;
  renderedFiles?: string[];
  renderedPages?: BatfishRenderedPage[];
  manifestJs?: string;
  cssUrl?: string;
  cssUrlPlaceholder?: boolean;
  inlineCssApplied?: boolean;
}

/** Page cache locations and keys prepared for an incremental render. */
export interface BatfishPageCacheOptions {
  cacheDirectory: string;
  routeKeys: Record<string, string>;
  templateCacheDirectory?: string;
  templateRouteKeys?: Record<string, string>;
  inlineCssTemplate?: boolean;
}

/** Options controlling incremental rendering and page-cache restoration. */
export interface BatfishRenderOptions {
  pageCache?: BatfishPageCacheOptions;
  restoreCachedPagesOnly?: boolean;
  restoreTemplatePagesOnly?: boolean;
  inlineTemplatePages?: boolean;
  routes?: any[];
}

/** Input for planning incremental HTML page caches (`batfishRender.planPageCache`). */
export interface BatfishPageCachePlanInput {
  config: BatfishConfig;
  cssFilename?: string;
  clientChunkHashes: Record<string, string>;
  assetsDirectory: string;
  shouldInlineCss: boolean;
  deferStaticCompilation: boolean;
}

/** Incremental page cache plan returned to the build orchestrator. */
export interface BatfishPageCachePlan {
  pageCache?: BatfishPageCacheOptions;
  routes: any[];
  pageCacheComplete: boolean;
  templateCacheComplete: boolean;
}

/** Contract for HTML rendering and post-build generation (`batfishHtml`). */
export interface BatfishHtmlContract {
  preloadBuild(): void;
  preloadInlineCss(): void;
  build(
    config: BatfishConfig,
    cssFilename?: string,
    options?: BatfishRenderOptions
  ): Promise<BatfishHtmlBuildResult | undefined>;
  inlineCss(
    outDir: string,
    cssFilename: string,
    options: BatfishOptions
  ): Promise<void>;
  generateSitemap(config: BatfishConfig): Promise<void>;
}

/** Contract for port checks and HTTP servers (`batfishServer`). */
export interface BatfishServerContract {
  checkPort(
    port: number,
    notify?: (message: string) => void,
    options?: { strictPort?: boolean; host?: string }
  ): Promise<number>;
  startDevServer(
    config: BatfishConfig,
    actualPort: number
  ): Promise<BatfishDevServer>;
  stopDevServer(server: BatfishDevServer | null | undefined): void;
  getPagesData(config: BatfishConfig): Promise<Record<string, BatfishPageData>>;
  createStaticServer(
    config: BatfishConfig,
    pagesData: Record<string, BatfishPageData>
  ): Promise<any>;
  closeServer(server: HttpServer): Promise<void>;
}

/** Contract for development watchers (`batfishWatcher`). */
export interface BatfishWatcherContract {
  watchWebpack(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined>;
  watchCss(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined>;
  watchNonPageFiles(
    config: BatfishConfig,
    options?: Partial<BatfishWatcherOptions>
  ): Promise<(() => void) | undefined>;
}

/** Contract for writing `.babelrc` files (`batfishBabelrc`). */
export interface BatfishBabelrcContract {
  write(options?: BatfishWriteBabelrcOptions): string;
}

/** Live descriptor for a plugin mounted by the `batfishPlugins` service. */
export interface BatfishPluginDescriptor {
  /** Cordis fiber id; stable across restarts and disposal. */
  id: number;
  /** Component or ancestor fiber name. */
  name: string;
  /** Current Cordis fiber lifecycle state. */
  state: FiberState;
  /** Component registered with Cordis. */
  component: Component;
  /** Raw configuration passed to the component. */
  config?: any;
}

/** Contract for mounting and managing user plugins (`batfishPlugins`). */
export interface BatfishPluginsContract {
  /** Mount a component or `{ plugin, config }` entry and await its activation. */
  use(plugin: BatfishCordisPlugin): Promise<BatfishPluginDescriptor>;
  /** Snapshot of every plugin mounted through this service. */
  list(): BatfishPluginDescriptor[];
  /** Look up a mounted plugin by its Cordis fiber id. */
  get(id: number): BatfishPluginDescriptor | undefined;
  /** Validate and apply new configuration to a mounted plugin. */
  update(id: number, config: unknown): Promise<void>;
  /** Restart a mounted plugin with its current configuration. */
  restart(id: number): Promise<void>;
  /** Dispose a mounted plugin and remove it from the registry. */
  dispose(id: number): Promise<void>;
}

/** Hook registration flavor supported by Rspack compiler hooks. */
export type BatfishRspackHookType = 'tap' | 'tapAsync' | 'tapPromise';

/** Options accepted when tapping a Rspack compiler hook through the bridge. */
export interface BatfishRspackTapOptions {
  name: string;
  fn: (...args: any[]) => any;
  type?: BatfishRspackHookType;
  stage?: number;
  before?: string | string[];
  effectContext?: Context;
}

/** Handle returned for a hook tap registered through the bridge. */
export interface BatfishRspackTapHandle {
  readonly active: boolean;
  dispose(): boolean;
  readonly hookTapCount: number;
}

/** Watching handle returned by the Rspack bridge. */
export interface BatfishRspackWatchHandle {
  readonly compiler: any;
  close(): void;
}

/** Contract for the only service allowed to touch Rspack APIs (`batfishRspack`). */
export interface BatfishRspackContract {
  createCompiler(config: any): any;
  compile(config: any): Promise<BatfishCompilerStats>;
  watch(
    config: any,
    watchOptions: any,
    handler: (error: any, stats: any) => void
  ): BatfishRspackWatchHandle;
  definePlugin(options: any): any;
  limitChunkCountPlugin(options: any): any;
  normalModuleReplacementPlugin(match: any, replacement: any): any;
  htmlPlugin(options: any): any;
  tapCompilerHook(
    compiler: any,
    hookName: string,
    options: BatfishRspackTapOptions
  ): BatfishRspackTapHandle;
  getCompilerHookTapCount(compiler: any, hookName: string): number;
}

/** Contract for the built-in build coordination plugin (`batfishBuildOrchestrator`). */
export interface BatfishBuildOrchestratorContract {
  /** Run the build pipeline and resolve when the build has finished. */
  run(): Promise<void>;
}

/** Contract for the event bus used for extensible async lifecycle broadcasts (`batfishEvents`). */
export interface BatfishEventBusContract {
  /** Subscribe to a lifecycle event; known lifecycle events infer handler arguments. */
  on<E extends string>(event: E, handler: BatfishEventHandler<E>): () => void;
  /** Broadcast an event and await all listeners; known lifecycle events validate arguments. */
  emit<E extends string>(event: E, ...args: BatfishEventArgs<E>): Promise<void>;
}

/** A saved incremental build state summary exposed to plugins. */
export interface BatfishBuildStateCheckResult {
  upToDate: boolean;
  canDeferStatic: boolean;
  canReuseClient: boolean;
  clientCacheKey?: string;
  /** Dependency paths recorded by the previous build. */
  dependencies: string[];
}

/** Input for inspecting incremental build state (`batfishBuildCache`). */
export interface BatfishBuildStateCheckInput {
  config: BatfishConfig;
  projectDirectory: string;
  rawConfig: unknown;
}

/** Input for saving incremental build state. */
export interface BatfishBuildStateSaveInput {
  config: BatfishConfig;
  projectDirectory: string;
  rawConfig: unknown;
  dependencyPaths: Iterable<string>;
  clientCacheKey?: string;
}

/** Input for saving cached client bundle artifacts. */
export interface BatfishClientArtifactsSaveInput {
  config: BatfishConfig;
  assetsDirectory: string;
  stats: BatfishCompilerStats;
  chunkHashes: Record<string, string>;
}

/** Input for restoring cached client bundle artifacts. */
export interface BatfishClientArtifactsRestoreInput {
  config: BatfishConfig;
  key: string;
  assetsDirectory: string;
}

/** Contract for incremental build state and client bundle caches (`batfishBuildCache`). */
export interface BatfishBuildCacheContract {
  /** Check saved build state; returns undefined when no usable state exists. */
  checkBuildState(
    input: BatfishBuildStateCheckInput
  ): Promise<BatfishBuildStateCheckResult | undefined>;
  /** Persist incremental build state after a completed build. */
  saveBuildState(input: BatfishBuildStateSaveInput): Promise<void>;
  /** Save browser artifacts for reuse when only styles changed. */
  saveClientArtifacts(
    input: BatfishClientArtifactsSaveInput
  ): Promise<string | undefined>;
  /** Restore cached browser artifacts for a known cache key. */
  restoreClientArtifacts(
    input: BatfishClientArtifactsRestoreInput
  ): Promise<{ chunkHashes: Record<string, string> } | undefined>;
}

/** Contract for the built-in render plugin (`batfishRender`). */
export interface BatfishRenderContract {
  /** Plan incremental page-cache keys and restoration readiness before rendering. */
  planPageCache(
    input: BatfishPageCachePlanInput
  ): Promise<BatfishPageCachePlan>;
  /** Render static HTML and register the resulting page assets. */
  render(
    config: BatfishConfig,
    cssFilename?: string,
    options?: BatfishRenderOptions
  ): Promise<BatfishHtmlBuildResult | undefined>;
}

/** Contract for the built-in eco plugin (`batfishEco`). */
export interface BatfishEcoContract {
  /** Generate the sitemap and register it in the asset registry. */
  generateSitemap(config: BatfishConfig): Promise<void>;
}

/** Input for post-render HTML optimizations such as CSS inlining and cache finalization. */
export interface BatfishOptimizeOptions {
  config: BatfishConfig;
  cssFilename?: string;
  renderedFiles?: string[];
  renderedPages?: BatfishRenderedPage[];
  manifestJs?: string;
  cssUrl?: string;
  cssUrlPlaceholder?: boolean;
  templateInlineCssApplied?: boolean;
  pageCacheDirectory?: string;
  shouldInlineCss: boolean;
}

/** Summary of the post-render optimization work that ran. */
export interface BatfishOptimizeResult {
  inlineCssPerformed: boolean;
  finalizedPageCache: boolean;
}

/** Contract for the built-in optimize plugin (`batfishOptimize`). */
export interface BatfishOptimizeContract {
  /** Run post-render optimizations for the current build. */
  optimize(options: BatfishOptimizeOptions): Promise<BatfishOptimizeResult>;
}

/** Outcome recorded for a measured build stage. */
export type BatfishPerformanceStageStatus =
  | 'completed'
  | 'cached'
  | 'skipped'
  | 'failed';

/** Build-wide context attached to a performance report. */
export interface BatfishPerformanceBuildContext {
  incremental?: boolean;
  production?: boolean;
}

/** Input accepted when recording a finished performance stage. */
export interface BatfishPerformanceStageInput {
  name: string;
  durationMs: number;
  status?: BatfishPerformanceStageStatus;
  metadata?: Record<string, unknown>;
}

/** A finished, analyzed stage measurement. */
export interface BatfishPerformanceStage {
  name: string;
  durationMs: number;
  status: BatfishPerformanceStageStatus;
  metadata?: Record<string, unknown>;
}

/** Handle returned by `startStage` for manually closing a timed stage. */
export interface BatfishPerformanceStageHandle {
  /** Close the stage with an outcome and optional metadata. */
  end(
    status?: BatfishPerformanceStageStatus,
    metadata?: Record<string, unknown>
  ): BatfishPerformanceStage;
}

/** Structured performance analysis for one build run. */
export interface BatfishPerformanceReport {
  startedAt: number;
  finishedAt?: number;
  durationMs: number;
  completed: boolean;
  context?: BatfishPerformanceBuildContext;
  stages: BatfishPerformanceStage[];
  slowestStage?: BatfishPerformanceStage;
  totalStageDurationMs: number;
}

/** Contract for the built-in performance analysis plugin (`batfishPerformance`). */
export interface BatfishPerformanceContract {
  /** Start a fresh performance measurement run. */
  beginBuild(context?: BatfishPerformanceBuildContext): void;
  /** Start a named stage manually; call `end` on the returned handle. */
  startStage(name: string): BatfishPerformanceStageHandle;
  /** Measure an async or sync task as a stage, recording failures too. */
  measureStage<T>(name: string, task: () => Promise<T> | T): Promise<T>;
  /** Record a completed stage measured elsewhere. */
  recordStage(input: BatfishPerformanceStageInput): BatfishPerformanceStage;
  /** Finalize the active build report, emit it, and return the result. */
  finishBuild(): Promise<BatfishPerformanceReport>;
  /** Read the latest report snapshot without finalizing the build. */
  getReport(): BatfishPerformanceReport;
  /** Format a report as a concise human-readable summary. */
  formatReport(report?: BatfishPerformanceReport): string;
}

/** Options passed to page discovery strategies. */
export interface BatfishPageDiscoveryOptions {
  /** Page files added or changed since the previous discovery, when known. */
  changedPageFiles?: Iterable<string>;
}

/** A page discovery strategy registered in `batfishPages`. */
export type BatfishPageDiscoveryStrategy = (
  config: BatfishConfig,
  options: BatfishPageDiscoveryOptions
) => Promise<Record<string, BatfishPageData>> | Record<string, BatfishPageData>;

/** Contract for the page discovery registry (`batfishPages`). */
export interface BatfishPageRegistryContract {
  /** Register a discovery strategy in merge order; returns an idempotent disposer. */
  registerStrategy(
    name: string,
    strategy: BatfishPageDiscoveryStrategy
  ): () => void;
  /** List registered strategy names in discovery order. */
  listStrategies(): string[];
  /** Run all registered strategies and merge their pages (later strategies win). */
  discover(
    config: BatfishConfig,
    options?: BatfishPageDiscoveryOptions
  ): Promise<Record<string, BatfishPageData>>;
}

/** Kinds of output assets tracked by `batfishAssetRegistry`. */
export type BatfishOutputAssetKind =
  | 'client'
  | 'stylesheet'
  | 'html'
  | 'sitemap'
  | 'public'
  | 'other';

/** An asset produced in the build output directory. */
export interface BatfishOutputAsset {
  /** Asset path relative to the output directory, using forward slashes. */
  path: string;
  /** Output role used by plugins to query related assets. */
  kind: BatfishOutputAssetKind;
  /** Service or plugin that produced the asset. */
  source?: string;
  /** Route path for rendered HTML pages. */
  route?: string;
}

/** Contract for the build output asset registry (`batfishAssetRegistry`). */
export interface BatfishAssetRegistryContract {
  /**
   * Register an output asset, replacing any entry with the same path; returns
   * an idempotent disposer that removes the entry only if still current.
   */
  register(asset: BatfishOutputAsset): () => void;
  /** List registered assets, optionally filtered by kind. */
  list(kind?: BatfishOutputAssetKind): BatfishOutputAsset[];
  /** Remove all registered assets. */
  clear(): void;
}

/** Contract for the content pipeline plugin (`batfishContent`). */
export interface BatfishContentContract {
  /** Generate the Rspack context module from discovered pages. */
  writeContextModule(config: BatfishConfig, options?: any): Promise<string>;
  /** Discover page metadata and front matter for a build or server. */
  getPagesData(config: BatfishConfig): Promise<Record<string, BatfishPageData>>;
  /** Start a page watcher that rebuilds the context module using owned caches. */
  watchContext(
    config: BatfishConfig,
    options: BatfishWatchContextOptions
  ): Promise<() => void>;
}

/** Contract for the content watch mode (`batfishContent.watchContext`). */
export interface BatfishWatchContextOptions {
  onError(error: unknown): void;
}

/** Contract for live reload coordination (`batfishHmr`). */
export interface BatfishHmrContract {
  /** Bind the dev server that receives live reload events. */
  attach(server: BatfishDevServer): () => void;
  /** Bind the compiler so lazy-compilation requests can be served. */
  attachCompiler(compiler: any): void;
  /** Queue a compilation result and emit targeted reload/HMR events when due. */
  handleCompilation(
    config: BatfishConfig,
    stats: any,
    shouldNotify: boolean
  ): Promise<void>;
  /** Report compilation errors so the browser can show an error overlay. */
  handleCompilationError(config: BatfishConfig, stats: any): void;
  /** Update stylesheet compilation errors shown in the browser overlay. */
  handleStyleErrors(errors: BatfishDevCompileError[]): void;
  /** Broadcast a reload event through `batfish/reload`. */
  emitReload(event: BatfishReloadEvent): void;
}

/** Contract for the development server orchestration plugin (`batfishDevServer`). */
export interface BatfishDevServerPluginContract {
  start(): Promise<void>;
}

/** Contract for production output finalization (`batfishOutput`). */
export interface BatfishOutputContract {
  generateSitemap(config: BatfishConfig): Promise<void>;
  cleanUpTempFiles(config: BatfishConfig): Promise<void>;
}

/** Full Cordis context augmentation contributed by the Batfish runtime. */
export interface BatfishCordisContext extends Context {
  batfishPlugins: BatfishPluginsContract;
  batfishConfig: BatfishConfigServiceContract;
  batfishFramework: BatfishFrameworkContract;
  batfishBuildOrchestrator: BatfishBuildOrchestratorContract;
  batfishEvents: BatfishEventBusContract;
  batfishRender: BatfishRenderContract;
  batfishEco: BatfishEcoContract;
  batfishBuildCache: BatfishBuildCacheContract;
  batfishOptimize: BatfishOptimizeContract;
  batfishPerformance: BatfishPerformanceContract;
  batfishPages: BatfishPageRegistryContract;
  batfishAssetRegistry: BatfishAssetRegistryContract;
  batfishContent: BatfishContentContract;
  batfishHmr: BatfishHmrContract;
  batfishDevServer: BatfishDevServerPluginContract;
  batfishOutput: BatfishOutputContract;
  batfishReporter: BatfishReporterContract;
  batfishWorkspace: BatfishWorkspaceContract;
  batfishWebpack: BatfishWebpackContract;
  batfishRspack: BatfishRspackContract;
  batfishStylesheets: BatfishStylesheetsContract;
  batfishAssets: BatfishAssetsContract;
  batfishHtml: BatfishHtmlContract;
  batfishServer: BatfishServerContract;
  batfishWatcher: BatfishWatcherContract;
  batfishBabelrc: BatfishBabelrcContract;
}

/** Public return value of `createApp` / `createBatfishApp`. */
export interface BatfishApp {
  /** Root Cordis context with all built-in services. */
  ctx: BatfishCordisContext;
  /** Legacy EventEmitter facade for Node API consumers. */
  emitter: BatfishEventEmitter;
  /** Validated configuration service. */
  configService: BatfishConfigServiceContract;
  /** Resolves after services, user plugins, and the command plugin are ready. */
  ready: Promise<void>;
  /** Dispose the Cordis context and run plugin/service disposers. */
  dispose(): Promise<void>;
}

export type {
  BatfishAppOptions,
  BatfishConfig,
  BatfishOptions,
  BatfishWatcherOptions,
  BatfishPluginEntry
};

/** Cordis plugin component alias used in public option types. */
export type BatfishCordisComponent = Component;

declare module 'cordis' {
  interface Context {
    batfishConfig: BatfishConfigServiceContract;
    batfishFramework: BatfishFrameworkContract;
    batfishBuildOrchestrator: BatfishBuildOrchestratorContract;
    batfishEvents: BatfishEventBusContract;
    batfishRender: BatfishRenderContract;
    batfishEco: BatfishEcoContract;
    batfishBuildCache: BatfishBuildCacheContract;
    batfishOptimize: BatfishOptimizeContract;
    batfishPerformance: BatfishPerformanceContract;
    batfishPages: BatfishPageRegistryContract;
    batfishAssetRegistry: BatfishAssetRegistryContract;
    batfishContent: BatfishContentContract;
    batfishHmr: BatfishHmrContract;
    batfishDevServer: BatfishDevServerPluginContract;
    batfishOutput: BatfishOutputContract;
    batfishPlugins: BatfishPluginsContract;
    batfishReporter: BatfishReporterContract;
    batfishWorkspace: BatfishWorkspaceContract;
    batfishWebpack: BatfishWebpackContract;
    batfishRspack: BatfishRspackContract;
    batfishStylesheets: BatfishStylesheetsContract;
    batfishAssets: BatfishAssetsContract;
    batfishHtml: BatfishHtmlContract;
    batfishServer: BatfishServerContract;
    batfishWatcher: BatfishWatcherContract;
    batfishBabelrc: BatfishBabelrcContract;
  }

  interface Events extends BatfishCordisEventSignatures {}
}
