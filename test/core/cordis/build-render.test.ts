import {
  createRenderOutcome,
  createRenderPreparation
} from '../../../packages/core/src/cordis/helpers/build-render';

describe('createRenderPreparation', () => {
  test('returns no render options without a page cache', () => {
    expect(
      createRenderPreparation({
        pageCacheComplete: false,
        templateCacheComplete: false,
        shouldInlineCss: false,
        deferStaticCompilation: true
      })
    ).toEqual({
      skippedStaticCompilation: false,
      restoreTemplateCache: false
    });
  });

  test('skips static compilation and restores cached routes when complete', () => {
    const pageCache = { cacheDirectory: '/cache', routeKeys: { '/': 'key' } };
    const routes = [{ path: '/', chunkName: 'page', is404: false }];
    expect(
      createRenderPreparation({
        pageCacheOptions: pageCache,
        routeManifestEntries: routes,
        pageCacheComplete: true,
        templateCacheComplete: false,
        shouldInlineCss: true,
        deferStaticCompilation: true
      })
    ).toEqual({
      skippedStaticCompilation: true,
      restoreTemplateCache: false,
      buildOptions: {
        pageCache,
        restoreCachedPagesOnly: true,
        routes
      }
    });
  });

  test('restores template cache and inline flag when template cache is complete', () => {
    const pageCache = {
      cacheDirectory: '/cache',
      routeKeys: { '/': 'key' },
      templateCacheDirectory: '/template',
      templateRouteKeys: { '/': 'template-key' },
      inlineCssTemplate: true
    };
    expect(
      createRenderPreparation({
        pageCacheOptions: pageCache,
        pageCacheComplete: false,
        templateCacheComplete: true,
        shouldInlineCss: true,
        deferStaticCompilation: true
      })
    ).toEqual({
      skippedStaticCompilation: true,
      restoreTemplateCache: true,
      buildOptions: {
        pageCache,
        restoreTemplatePagesOnly: true,
        inlineTemplatePages: true,
        routes: []
      }
    });
  });

  test('keeps static compilation when deferred cache is incomplete', () => {
    const pageCache = { cacheDirectory: '/cache', routeKeys: { '/': 'key' } };
    expect(
      createRenderPreparation({
        pageCacheOptions: pageCache,
        pageCacheComplete: false,
        templateCacheComplete: false,
        shouldInlineCss: false,
        deferStaticCompilation: true
      })
    ).toEqual({
      skippedStaticCompilation: false,
      restoreTemplateCache: false,
      buildOptions: { pageCache }
    });
  });

  test('does not skip static compilation when deferral is disabled', () => {
    const pageCache = { cacheDirectory: '/cache', routeKeys: { '/': 'key' } };
    expect(
      createRenderPreparation({
        pageCacheOptions: pageCache,
        pageCacheComplete: true,
        templateCacheComplete: true,
        shouldInlineCss: true,
        deferStaticCompilation: false
      })
    ).toEqual({
      skippedStaticCompilation: false,
      restoreTemplateCache: false,
      buildOptions: { pageCache }
    });
  });
});

describe('createRenderOutcome', () => {
  test('returns safe defaults when render produces no result', () => {
    expect(
      createRenderOutcome({
        result: undefined,
        hasPageCache: false,
        shouldInlineCss: true
      })
    ).toEqual({
      totalPageCount: 0,
      renderedPages: undefined,
      cssUrlPlaceholder: false,
      templateInlineCssApplied: false,
      reusedPageCount: 0,
      reusedPagesMessage: undefined,
      hasRenderedPages: true,
      willInlineCss: true
    });
  });

  test('normalizes rendered files, reused-page count, and plural notifications', () => {
    const renderedFiles = ['a.html', 'b.html'];
    const outcome = createRenderOutcome({
      result: { totalPages: 5, renderedFiles },
      hasPageCache: false,
      shouldInlineCss: true
    });
    expect(outcome).toMatchObject({
      totalPageCount: 5,
      renderedFiles,
      reusedPageCount: 3,
      reusedPagesMessage: 'Reused 3 cached HTML pages.',
      hasRenderedPages: true,
      willInlineCss: true
    });

    const singular = createRenderOutcome({
      result: { totalPages: 2, renderedFiles: ['a.html'] },
      hasPageCache: false,
      shouldInlineCss: false
    });
    expect(singular.reusedPagesMessage).toBe('Reused 1 cached HTML page.');
    expect(singular.willInlineCss).toBe(false);

    const clamped = createRenderOutcome({
      result: { totalPages: 1, renderedFiles: ['a.html', 'b.html'] },
      hasPageCache: false,
      shouldInlineCss: false
    });
    expect(clamped.reusedPageCount).toBe(0);
    expect(clamped.reusedPagesMessage).toBeUndefined();
  });

  test('reports reused cached static HTML when no pages were rendered', () => {
    const outcome = createRenderOutcome({
      result: { totalPages: 2, renderedFiles: [] },
      hasPageCache: false,
      shouldInlineCss: true
    });
    expect(outcome.reusedPageCount).toBe(2);
    expect(outcome.reusedPagesMessage).toBe('Reused cached static HTML.');
    expect(outcome.hasRenderedPages).toBe(false);
    expect(outcome.willInlineCss).toBe(false);
  });

  test('extracts page-cache metadata only when a page cache was planned', () => {
    const result = {
      totalPages: 1,
      renderedFiles: ['a.html'],
      renderedPages: [{ routePath: '/', filePath: 'a.html' }],
      manifestJs: 'manifest.js',
      cssUrl: '/assets/style.css',
      cssUrlPlaceholder: true,
      inlineCssApplied: true
    };
    const withCache = createRenderOutcome({
      result,
      hasPageCache: true,
      shouldInlineCss: true
    });
    expect(withCache).toMatchObject({
      renderedPages: result.renderedPages,
      manifestJs: 'manifest.js',
      cssUrl: '/assets/style.css',
      cssUrlPlaceholder: true,
      templateInlineCssApplied: true,
      willInlineCss: false
    });

    const withoutCache = createRenderOutcome({
      result,
      hasPageCache: false,
      shouldInlineCss: true
    });
    expect(withoutCache.renderedPages).toBe(result.renderedPages);
    expect(withoutCache.manifestJs).toBeUndefined();
    expect(withoutCache.cssUrl).toBeUndefined();
    expect(withoutCache.cssUrlPlaceholder).toBe(false);
    expect(withoutCache.templateInlineCssApplied).toBe(false);
    expect(withoutCache.willInlineCss).toBe(true);
  });
});
