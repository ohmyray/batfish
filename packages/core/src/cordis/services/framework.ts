import { Context, Service } from 'cordis';
import { createFrameworkCompiler } from '../../config/framework-compiler';
import type { BatfishFrameworkContract } from '@israyyo/batfish-types';

/**
 * Cordis service that owns framework detection and lazy resolution of optional
 * framework compiler dependencies. Babel and Webpack config builders receive
 * this service instead of probing framework packages at module load time.
 */
export default class BatfishFramework
  extends Service
  implements BatfishFrameworkContract
{
  static inject = ['batfishConfig'];
  private readonly serviceContext: Context;
  private compilerCache?: BatfishFrameworkContract;

  constructor(ctx: Context) {
    super(ctx, 'batfishFramework');
    this.serviceContext = ctx;
  }

  private getCompiler(): BatfishFrameworkContract {
    if (!this.compilerCache) {
      this.compilerCache = createFrameworkCompiler(
        this.serviceContext.batfishConfig.config
      );
    }
    return this.compilerCache;
  }

  get framework() {
    return this.serviceContext.batfishConfig.config.framework === 'vue'
      ? ('vue' as const)
      : ('react' as const);
  }

  get isVueFramework() {
    return this.framework === 'vue';
  }

  get usesVueCompiler() {
    return (
      this.isVueFramework ||
      Boolean(this.serviceContext.batfishConfig.config.vue?.islands)
    );
  }

  resolveVueLoader(): string {
    return this.getCompiler().resolveVueLoader();
  }

  loadVueLoaderPlugin(): any {
    return this.getCompiler().loadVueLoaderPlugin();
  }

  resolveVueStyleLoader(): string {
    return this.getCompiler().resolveVueStyleLoader();
  }

  resolveCssLoader(): string {
    return this.getCompiler().resolveCssLoader();
  }

  resolveVueBabelJsxPlugin(): string {
    return this.getCompiler().resolveVueBabelJsxPlugin();
  }

  resolveVueMarkdownIt(): string {
    return this.getCompiler().resolveVueMarkdownIt();
  }

  resolveReactBabelPreset(): string {
    return this.getCompiler().resolveReactBabelPreset();
  }

  resolveReactJsxSourcePlugin(): string {
    return this.getCompiler().resolveReactJsxSourcePlugin();
  }

  resolveReactJsxSelfPlugin(): string {
    return this.getCompiler().resolveReactJsxSelfPlugin();
  }

  resolveReactPropTypesPlugin(): string {
    return this.getCompiler().resolveReactPropTypesPlugin();
  }

  resolveJsxtremeBabelPlugin(): string {
    return this.getCompiler().resolveJsxtremeBabelPlugin();
  }

  resolveJsxtremeMarkdownLoader(): string {
    return this.getCompiler().resolveJsxtremeMarkdownLoader();
  }

  supportsReactRefresh(): boolean {
    return this.getCompiler().supportsReactRefresh();
  }

  resolveReactRefreshPlugin(): string {
    return this.getCompiler().resolveReactRefreshPlugin();
  }

  resolveReactRefreshBabelPlugin(): string {
    return this.getCompiler().resolveReactRefreshBabelPlugin();
  }

  getLoaderSearchDirectories(): string[] {
    return this.getCompiler().getLoaderSearchDirectories();
  }

  getCacheFingerprint(): string {
    return this.getCompiler().getCacheFingerprint();
  }
}
