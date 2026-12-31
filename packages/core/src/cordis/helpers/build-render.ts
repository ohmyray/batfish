import type {
  BatfishPageCacheOptions,
  BatfishRenderOptions
} from '@israyyo/batfish-types';

export interface BatfishRenderPreparationInput {
  pageCacheOptions?: BatfishPageCacheOptions;
  routeManifestEntries?: any[];
  pageCacheComplete: boolean;
  templateCacheComplete: boolean;
  shouldInlineCss: boolean;
  deferStaticCompilation: boolean;
}

export interface BatfishRenderPreparationResult {
  skippedStaticCompilation: boolean;
  restoreTemplateCache: boolean;
  buildOptions?: BatfishRenderOptions;
}

/**
 * Decide whether static compilation can be skipped for this run and build the
 * render options consumed by `batfishRender.render`.
 */
export function createRenderPreparation(
  input: BatfishRenderPreparationInput
): BatfishRenderPreparationResult {
  const {
    pageCacheOptions,
    routeManifestEntries,
    pageCacheComplete,
    templateCacheComplete,
    shouldInlineCss,
    deferStaticCompilation
  } = input;
  let skippedStaticCompilation = false;
  let restoreTemplateCache = false;
  if (deferStaticCompilation) {
    if (pageCacheOptions && pageCacheComplete) {
      skippedStaticCompilation = true;
    } else if (pageCacheOptions?.inlineCssTemplate && templateCacheComplete) {
      skippedStaticCompilation = true;
      restoreTemplateCache = true;
    }
  }
  if (!pageCacheOptions) {
    return {
      skippedStaticCompilation,
      restoreTemplateCache
    };
  }
  const buildOptions: BatfishRenderOptions = {
    pageCache: pageCacheOptions
  };
  if (restoreTemplateCache) {
    buildOptions.restoreTemplatePagesOnly = true;
    if (shouldInlineCss) buildOptions.inlineTemplatePages = true;
    buildOptions.routes = routeManifestEntries || [];
  } else if (skippedStaticCompilation) {
    buildOptions.restoreCachedPagesOnly = true;
    buildOptions.routes = routeManifestEntries || [];
  }
  return {
    skippedStaticCompilation,
    restoreTemplateCache,
    buildOptions
  };
}
