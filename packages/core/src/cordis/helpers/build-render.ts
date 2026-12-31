import type {
  BatfishHtmlBuildResult,
  BatfishPageCacheOptions,
  BatfishRenderedPage,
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

export interface BatfishRenderOutcomeInput {
  result?: BatfishHtmlBuildResult;
  hasPageCache: boolean;
  shouldInlineCss: boolean;
}

export interface BatfishRenderOutcome {
  totalPageCount: number;
  renderedFiles?: string[];
  renderedPages?: BatfishRenderedPage[];
  manifestJs?: string;
  cssUrl?: string;
  cssUrlPlaceholder: boolean;
  templateInlineCssApplied: boolean;
  reusedPageCount: number;
  reusedPagesMessage?: string;
  hasRenderedPages: boolean;
  willInlineCss: boolean;
}

/**
 * Normalize the optional result returned by `batfishRender.render` into the
 * fields consumed by post-render optimization, progress reporting, and user
 * notifications. Page-cache metadata is only accepted when a page cache was
 * planned for this build.
 */
export function createRenderOutcome(
  input: BatfishRenderOutcomeInput
): BatfishRenderOutcome {
  const { result, hasPageCache, shouldInlineCss } = input;
  let totalPageCount = 0;
  let renderedFiles: string[] | undefined;
  let renderedPages: BatfishRenderedPage[] | undefined;
  let manifestJs: string | undefined;
  let cssUrl: string | undefined;
  let cssUrlPlaceholder = false;
  let templateInlineCssApplied = false;
  if (result && typeof result === 'object') {
    totalPageCount =
      typeof result.totalPages === 'number' ? result.totalPages : 0;
    if (Array.isArray(result.renderedFiles)) {
      renderedFiles = result.renderedFiles;
    }
    if (Array.isArray(result.renderedPages)) {
      renderedPages = result.renderedPages;
    }
    if (hasPageCache) {
      manifestJs = result.manifestJs;
      cssUrl = typeof result.cssUrl === 'string' ? result.cssUrl : undefined;
      cssUrlPlaceholder = Boolean(result.cssUrlPlaceholder);
      templateInlineCssApplied = Boolean(result.inlineCssApplied);
    }
  }
  let reusedPageCount = 0;
  if (totalPageCount > 0 && renderedFiles) {
    reusedPageCount = Math.max(0, totalPageCount - renderedFiles.length);
  }
  let reusedPagesMessage: string | undefined;
  if (totalPageCount > 0 && renderedFiles && renderedFiles.length === 0) {
    reusedPagesMessage = 'Reused cached static HTML.';
  } else if (reusedPageCount > 0) {
    reusedPagesMessage = `Reused ${reusedPageCount} cached HTML page${
      reusedPageCount === 1 ? '' : 's'
    }.`;
  }
  const hasRenderedPages = !renderedFiles || renderedFiles.length > 0;
  const willInlineCss =
    shouldInlineCss && hasRenderedPages && !templateInlineCssApplied;
  return {
    totalPageCount,
    ...(renderedFiles ? { renderedFiles } : {}),
    ...(renderedPages ? { renderedPages } : {}),
    ...(manifestJs !== undefined ? { manifestJs } : {}),
    ...(cssUrl !== undefined ? { cssUrl } : {}),
    cssUrlPlaceholder,
    templateInlineCssApplied,
    reusedPageCount,
    ...(reusedPagesMessage ? { reusedPagesMessage } : {}),
    hasRenderedPages,
    willInlineCss
  };
}
