import { createRenderPreparation } from '../../../packages/core/src/cordis/helpers/build-render';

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
