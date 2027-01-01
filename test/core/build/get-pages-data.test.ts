import fs from 'fs';
import os from 'os';
import path from 'path';
import getPagesData, {
  createPagesDataCache
} from '../../../packages/core/src/build/pages/get-pages-data';
import validateConfig from '../../../packages/core/src/config/validate-config';
import { normalizePath } from '../../../packages/core/src/shared/utils/normalize-path';

describe('getPagesData', () => {
  const fixtureDir = path.join(__dirname, '../../fixtures/get-pages-data');
  test('discovers Vue SFC pages only when framework is vue', async () => {
    const tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-vue-pages-')
    );
    try {
      fs.writeFileSync(
        path.join(tempDir, 'index.vue'),
        `<!--
---
title: Vue home
description: Vue page description
---
-->
<template><main>Home</main></template>
`
      );
      fs.mkdirSync(path.join(tempDir, 'guide'));
      fs.writeFileSync(
        path.join(tempDir, 'guide/index.vue'),
        `<!--
---
title: Guide
---
-->
<template><main>Guide</main></template>
`
      );
      fs.writeFileSync(
        path.join(tempDir, 'tsx-page.tsx'),
        `/*---
title: TSX page
---*/
export default { render: () => null };
`
      );

      const reactPages = await getPagesData(
        validateConfig({ srcDir: tempDir })
      );
      expect(reactPages['/']).toBeUndefined();
      expect(reactPages['/guide/']).toBeUndefined();

      const vuePages = await getPagesData(
        validateConfig({ srcDir: tempDir, framework: 'vue' })
      );
      expect(vuePages['/'].frontMatter).toEqual({
        title: 'Vue home',
        description: 'Vue page description'
      });
      expect(vuePages['/guide/'].frontMatter).toEqual({ title: 'Guide' });
      expect(vuePages['/tsx-page/'].filePath).toMatch(/tsx-page\.tsx$/);
      expect(vuePages['/tsx-page/'].frontMatter).toEqual({
        title: 'TSX page'
      });
      expect(vuePages['/404/'].filePath).toMatch(
        /vue[/\\]default-not-found\.[jt]s$/
      );
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test('registers home page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/']).not.toBeUndefined();
      expect(normalizePath(result['/'].filePath)).toMatch(
        /get-pages-data\/index\.js$/
      );
    });
  });

  test('registers JS index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/']).not.toBeUndefined();
      expect(normalizePath(result['/about/'].filePath)).toMatch(
        /get-pages-data\/about\/index\.js$/
      );
    });
  });

  test('registers JS non-index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/work/animals/horses/ed/']).not.toBeUndefined();
      expect(
        normalizePath(result['/work/animals/horses/ed/'].filePath)
      ).toMatch(/get-pages-data\/work\/animals\/horses\/ed\.js$/);
    });
  });

  test('registers Markdown index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/team/']).not.toBeUndefined();
      expect(normalizePath(result['/about/team/'].filePath)).toMatch(
        /get-pages-data\/about\/team\/index\.md$/
      );
    });
  });

  test('registers Markdown non-index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/security/']).not.toBeUndefined();
      expect(normalizePath(result['/about/security/'].filePath)).toMatch(
        /get-pages-data\/about\/security\.md$/
      );
    });
  });

  test('registers JSX non-index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/widget/']).not.toBeUndefined();
      expect(normalizePath(result['/about/widget/'].filePath)).toMatch(
        /get-pages-data\/about\/widget\.jsx$/
      );
      expect(result['/about/widget/'].frontMatter).toEqual({
        title: 'JSX widget'
      });
    });
  });

  test('registers TypeScript TSX index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/typescript/']).not.toBeUndefined();
      expect(normalizePath(result['/typescript/'].filePath)).toMatch(
        /get-pages-data\/typescript\/index\.tsx$/
      );
      expect(result['/typescript/'].frontMatter).toEqual({
        title: 'TSX index'
      });
    });
  });

  test('registers TypeScript non-index page', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/typescript/guide/']).not.toBeUndefined();
      expect(normalizePath(result['/typescript/guide/'].filePath)).toMatch(
        /get-pages-data\/typescript\/guide\.ts$/
      );
      expect(result['/typescript/guide/'].frontMatter).toEqual({
        title: 'TS guide'
      });
    });
  });

  test('registers JS index page with base', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: 'foo'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/about/']).not.toBeUndefined();
      expect(normalizePath(result['/foo/about/'].filePath)).toMatch(
        /get-pages-data\/about\/index\.js$/
      );
    });
  });

  test('registers JS non-index page with base', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: '/foo'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/work/animals/horses/ed/']).not.toBeUndefined();
      expect(
        normalizePath(result['/foo/work/animals/horses/ed/'].filePath)
      ).toMatch(/get-pages-data\/work\/animals\/horses\/ed\.js$/);
    });
  });

  test('registers Markdown index page with base', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: '/foo/'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/about/team/']).not.toBeUndefined();
      expect(normalizePath(result['/foo/about/team/'].filePath)).toMatch(
        /get-pages-data\/about\/team\/index\.md$/
      );
    });
  });

  test('registers Markdown non-index page with base', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: 'foo'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/about/security/']).not.toBeUndefined();
      expect(normalizePath(result['/foo/about/security/'].filePath)).toMatch(
        /get-pages-data\/about\/security\.md$/
      );
    });
  });

  test('does not duplicate slash on homepage when base === /', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: '/'
    });
    return getPagesData(config).then((result) => {
      expect(result['/']).not.toBeUndefined();
      expect(normalizePath(result['/'].filePath)).toMatch(
        /get-pages-data\/index\.js$/
      );
    });
  });

  test('does not register files that are not JS or Markdown', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/style/']).toBeUndefined();
    });
  });

  test('does not register files that match pages.copy', () => {
    const config = validateConfig({
      srcDir: path.join(__dirname, '../../fixtures/get-pages-data-unprocessed'),
      pages: { copy: ['is-not.js', 'maybe/**/*.md'] }
    });
    return getPagesData(config).then((result) => {
      expect(result['/is/']).not.toBeUndefined();
      expect(result['/maybe/yes/']).not.toBeUndefined();
      expect(result['/is-not/']).toBeUndefined();
      expect(result['/maybe/definitely-not/']).toBeUndefined();
    });
  });

  test('registers JS front matter', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/work/animals/horses/ed/'].frontMatter).toEqual({
        name: "Ed's page"
      });
    });
  });

  test('registers Markdown front matter', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/team/'].frontMatter).toEqual({
        name: 'Team page'
      });
    });
  });

  test('includes draft page in development mode', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      production: false
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/']).not.toBeUndefined();
    });
  });

  test('reuses cached page data and refreshes only changed files', async () => {
    const srcDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-pages-cache-')
    );
    try {
      const firstPage = path.join(srcDir, 'first.md');
      const secondPage = path.join(srcDir, 'second.md');
      fs.writeFileSync(firstPage, '---\ntitle: First\n---\n# First\n');
      fs.writeFileSync(secondPage, '---\ntitle: Second\n---\n# Second\n');
      const config = validateConfig({
        srcDir,
        production: false
      });
      const cache = createPagesDataCache();
      const first = await getPagesData(config, { cache });
      const second = await getPagesData(config, { cache });
      expect(second['/first/'].frontMatter).toBe(first['/first/'].frontMatter);
      expect(second['/second/'].frontMatter).toBe(
        first['/second/'].frontMatter
      );

      fs.writeFileSync(firstPage, '---\ntitle: Updated\n---\n# Updated\n');
      const future = new Date(Date.now() + 5000);
      fs.utimesSync(firstPage, future, future);
      const third = await getPagesData(config, { cache });
      expect(third['/first/'].frontMatter).toEqual({ title: 'Updated' });
      expect(third['/first/'].frontMatter).not.toBe(
        first['/first/'].frontMatter
      );
      expect(third['/second/'].frontMatter).toBe(first['/second/'].frontMatter);

      fs.rmSync(secondPage);
      const fourth = await getPagesData(config, { cache });
      expect(fourth['/second/']).toBeUndefined();
      expect(cache.entries.has(secondPage)).toBe(false);
    } finally {
      fs.rmSync(srcDir, { recursive: true, force: true });
    }
  });

  test('refreshes only changed page files when the cache is initialized', async () => {
    const srcDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-pages-incremental-')
    );
    try {
      const firstPage = path.join(srcDir, 'first.md');
      const secondPage = path.join(srcDir, 'second.md');
      const addedPage = path.join(srcDir, 'nested', 'added.md');
      fs.writeFileSync(firstPage, '---\ntitle: First\n---\n# First\n');
      fs.writeFileSync(secondPage, '---\ntitle: Second\n---\n# Second\n');
      const config = validateConfig({
        srcDir,
        production: false
      });
      const cache = createPagesDataCache();
      const first = await getPagesData(config, { cache });
      expect(cache.initialized).toBe(true);

      fs.writeFileSync(firstPage, '---\ntitle: Updated\n---\n# Updated\n');
      const second = await getPagesData(config, {
        cache,
        changedPageFiles: ['first.md', firstPage]
      });
      expect(second['/first/'].frontMatter).toEqual({ title: 'Updated' });
      expect(second['/second/'].frontMatter).toBe(
        first['/second/'].frontMatter
      );

      fs.mkdirSync(path.dirname(addedPage), { recursive: true });
      fs.writeFileSync(addedPage, '---\ntitle: Added\n---\n');
      const third = await getPagesData(config, {
        cache,
        changedPageFiles: ['nested/added.md', 'image.png']
      });
      expect(third['/nested/added/'].frontMatter).toEqual({ title: 'Added' });
      expect(third['/second/'].frontMatter).toBe(first['/second/'].frontMatter);

      fs.rmSync(secondPage);
      const fourth = await getPagesData(config, {
        cache,
        changedPageFiles: ['second.md']
      });
      expect(fourth['/second/']).toBeUndefined();
      expect(cache.entries.has(secondPage)).toBe(false);
      expect(fourth['/nested/added/']).toBeDefined();
    } finally {
      fs.rmSync(srcDir, { recursive: true, force: true });
    }
  });

  test('does not include draft page in production mode', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      production: true
    });
    return getPagesData(config).then((result) => {
      expect(result['/about/']).toBeUndefined();
    });
  });

  test('includes the default 404 page in development mode', () => {
    const config = validateConfig({
      srcDir: fixtureDir
    });
    return getPagesData(config).then((result) => {
      expect(result['/404/']).not.toBeUndefined();
      expect(result['/404/'].is404).toBe(true);
      expect(normalizePath(result['/404/'].filePath)).toMatch(
        /default-not-found\.(ts|tsx|js)$/
      );
    });
  });

  test('with base, includes the default 404 page in development mode', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      base: 'foo'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/404/']).not.toBeUndefined();
      expect(result['/foo/404/'].is404).toBe(true);
      expect(normalizePath(result['/foo/404/'].filePath)).toMatch(
        /default-not-found\.(ts|tsx|js)$/
      );
    });
  });

  test('does not include the default 404 page in production mode', () => {
    const config = validateConfig({
      srcDir: fixtureDir,
      production: true
    });
    return getPagesData(config).then((result) => {
      expect(result['/404/']).toBeUndefined();
    });
  });

  test('does not include the default 404 page in SPA mode', () => {
    const config = validateConfig({
      srcDir: path.join(__dirname, '../../fixtures/get-pages-data-spa'),
      spa: true,
      production: false
    });
    return getPagesData(config).then((result) => {
      expect(result['/404/']).toBeUndefined();
    });
  });

  test('does not include the default 404 page if there is a custom 404 JS page', () => {
    const config = validateConfig({
      srcDir: path.join(__dirname, '../../fixtures/get-pages-data-404-js')
    });
    return getPagesData(config).then((result) => {
      expect(result['/404/']).not.toBeUndefined();
      expect(result['/404/'].is404).toBe(true);
      expect(result['/404/'].filePath).not.toMatch(
        /default-not-found\.(ts|tsx|js)$/
      );
      expect(normalizePath(result['/404/'].filePath)).toMatch(
        /get-pages-data-404-js\/404\.js$/
      );
      expect(result['/404/'].frontMatter).toEqual({
        title: 'Not found'
      });
    });
  });

  test('with base, does not include the default 404 page if there is a custom 404 JS page', () => {
    const config = validateConfig({
      srcDir: path.join(__dirname, '../../fixtures/get-pages-data-404-js'),
      base: 'foo/bar'
    });
    return getPagesData(config).then((result) => {
      expect(result['/foo/bar/404/']).not.toBeUndefined();
      expect(result['/foo/bar/404/'].is404).toBe(true);
      expect(result['/foo/bar/404/'].filePath).not.toMatch(
        /default-not-found\.(ts|tsx|js)$/
      );
      expect(normalizePath(result['/foo/bar/404/'].filePath)).toMatch(
        /get-pages-data-404-js\/404\.js$/
      );
      expect(result['/foo/bar/404/'].frontMatter).toEqual({
        title: 'Not found'
      });
    });
  });

  test('does not include the default 404 page if there is a custom 404 Markdown page', () => {
    const config = validateConfig({
      srcDir: path.join(__dirname, '../../fixtures/get-pages-data-404-md')
    });
    return getPagesData(config).then((result) => {
      expect(result['/404/']).not.toBeUndefined();
      expect(result['/404/'].is404).toBe(true);
      expect(result['/404/'].filePath).not.toMatch(
        /default-not-found\.(ts|tsx|js)$/
      );
      expect(normalizePath(result['/404/'].filePath)).toMatch(
        /get-pages-data-404-md\/404\.md$/
      );
      expect(result['/404/'].frontMatter).toEqual({
        title: 'Not found'
      });
    });
  });
});
