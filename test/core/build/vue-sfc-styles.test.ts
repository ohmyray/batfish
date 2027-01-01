import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import compileStylesheets from '../../../packages/core/src/build/css/compile-stylesheets';
import {
  collectVueSfcStylesheets,
  hasVueSfcStylesheets
} from '../../../packages/core/src/build/css/vue-sfc-styles';
import { slash } from '../../../packages/core/src/shared/utils/normalize-path';

function createTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-vue-styles-'));
}

describe('Vue SFC stylesheet extraction', () => {
  let root: string;
  let config: any;

  beforeEach(() => {
    root = createTempDir();
    const pagesDir = path.join(root, 'src/pages');
    const componentsDir = path.join(root, 'src/components');
    fs.mkdirSync(pagesDir, { recursive: true });
    fs.mkdirSync(componentsDir, { recursive: true });
    fs.writeFileSync(
      path.join(root, 'src/styles.css'),
      '.global { color: red; }'
    );
    fs.writeFileSync(
      path.join(componentsDir, 'counter.vue'),
      `<template><button class="counter">{{ count }}</button></template>
<script setup>
import { ref } from 'vue';
const count = ref(0);
</script>
<style scoped>
.counter { border-radius: 12px; color: blue; }
</style>`
    );
    fs.writeFileSync(
      path.join(pagesDir, 'index.vue'),
      `<template><main class="page"><Counter /></main></template>
<script setup>
import Counter from '../components/counter.vue';
</script>
<style>
.page { padding: 20px; }
</style>`
    );
    config = {
      production: true,
      framework: 'vue',
      vue: { islands: false },
      srcDir: pagesDir,
      outDir: path.join(root, 'out'),
      cacheDir: path.join(root, 'tmp'),
      assetsDir: 'assets',
      base: '/',
      styles: [path.join(root, 'src/styles.css')],
      postcss: { plugins: [] },
      devtool: { development: false, production: false },
      browsers: ['> 5%', 'last 2 versions'],
      devBrowsers: ['Chrome >= 88']
    };
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('detects SFC style blocks across pages and components', () => {
    expect(hasVueSfcStylesheets(config)).toBe(true);
    expect(hasVueSfcStylesheets({ ...config, production: false })).toBe(false);
    expect(hasVueSfcStylesheets({ ...config, framework: 'react' })).toBe(false);
  });

  test('compiles scoped and plain SFC styles into the production stylesheet', async () => {
    const stylesheets = collectVueSfcStylesheets(config);
    expect(stylesheets).toHaveLength(2);
    const cssPath = await compileStylesheets(config);
    if (!cssPath) throw new Error('Expected compiled CSS path');
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(css).toContain('.global');
    expect(css).toContain('.page');
    expect(css).toMatch(/\.counter\[data-v-[0-9a-f]{8}\]/);
    // The scoped selector must use vue-loader's component id.
    const source = fs.readFileSync(
      path.join(root, 'src/components/counter.vue'),
      'utf8'
    );
    const relative = slash(
      path
        .relative(process.cwd(), path.join(root, 'src/components/counter.vue'))
        .replace(/^(\.\.[/\\])+/, '')
    );
    const hash = createRequireFromVueLoader()('hash-sum')(
      `${relative}\n${source.replace(/\r\n/g, '\n')}`
    );
    expect(css).toContain(`.counter[data-v-${hash}]`);
  });

  test('compiles SFC styles when no global stylesheet is configured', async () => {
    const cssPath = await compileStylesheets({ ...config, styles: [] });
    if (!cssPath) throw new Error('Expected compiled CSS path');
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(css).toMatch(/\.counter\[data-v-[0-9a-f]{8}\]/);
    expect(css).toContain('.page');
  });

  test('keeps SFC styles client-injected during development', async () => {
    const devConfig = { ...config, production: false, styles: [] };
    expect(collectVueSfcStylesheets(devConfig)).toEqual([]);
    expect(await compileStylesheets(devConfig)).toBeUndefined();
  });
});

function createRequireFromVueLoader() {
  const requireFromHere = createRequire(import.meta.url);
  return createRequire(requireFromHere.resolve('vue-loader'));
}
