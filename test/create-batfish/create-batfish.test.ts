import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  scaffoldDocsProject,
  toPackageName,
  toSiteTitle
} from '../../packages/create-batfish/src/index';
import { parseArgs, runCli } from '../../packages/create-batfish/src/cli';

const ownPackageJson = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'packages/create-batfish/package.json'),
    'utf8'
  )
);

describe('create-batfish', () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'create-batfish-'));
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  test('normalizes package names and derives readable site titles', () => {
    expect(toPackageName('My Docs!')).toBe('my-docs');
    expect(toPackageName('  My_Docs  ')).toBe('my_docs');
    expect(toPackageName('我的文档')).toBe('batfish-docs');
    expect(toSiteTitle('my-docs')).toBe('My Docs');
    expect(toSiteTitle('acme_docs')).toBe('Acme Docs');
    expect(toSiteTitle('我的文档')).toBe('我的文档');
  });

  test('scaffolds a complete docs project', () => {
    const targetDir = path.join(tempRoot, 'my-docs');
    const result = scaffoldDocsProject({ targetDir });

    expect(result.projectName).toBe('my-docs');
    expect(result.siteTitle).toBe('My Docs');
    expect(result.files).toContain('package.json');
    expect(result.files).toContain('batfish.config.mjs');
    expect(result.files).toContain('src/components/docs-layout.jsx');
    expect(result.files).toContain('src/pages/404.jsx');
    expect(result.files).toContain('src/pages/favicon.svg');
    expect(result.files).toContain('src/pages/favicon.ico');
    expect(result.files).toContain('src/pages/index.md');
    expect(result.files).toContain('src/pages/guide/getting-started.md');
    expect(result.files).toContain('src/styles.css');
    expect(result.files).toContain('.gitignore');

    const packageJson = JSON.parse(
      fs.readFileSync(path.join(targetDir, 'package.json'), 'utf8')
    );
    expect(packageJson.name).toBe('my-docs');
    expect(packageJson.private).toBe(true);
    expect(packageJson.scripts).toEqual({
      dev: 'batfish start',
      build: 'batfish build',
      preview: 'batfish serve-static'
    });
    expect(packageJson.dependencies.react).toBeDefined();
    expect(packageJson.dependencies['react-dom']).toBeDefined();
    expect(packageJson.dependencies['react-helmet']).toBeDefined();
    expect(packageJson.devDependencies['@israyyo/batfish']).toBe(
      `^${ownPackageJson.version}`
    );
    for (const dependency of [
      '@babel/plugin-transform-react-jsx-self',
      '@babel/plugin-transform-react-jsx-source',
      '@babel/preset-react',
      '@mapbox/babel-plugin-transform-jsxtreme-markdown',
      '@mapbox/jsxtreme-markdown-loader',
      '@rspack/plugin-react-refresh',
      'babel-plugin-transform-react-remove-prop-types',
      'react-refresh'
    ]) {
      expect(packageJson.devDependencies[dependency]).toBeDefined();
    }
    expect(packageJson.dependencies.vue).toBeUndefined();
    expect(packageJson.devDependencies.vue).toBeUndefined();
    for (const dependency of [
      '@vue/babel-plugin-jsx',
      '@vue/compiler-sfc',
      'rspack-vue-loader',
      'vue-loader',
      'vue-style-loader'
    ]) {
      expect(packageJson.devDependencies[dependency]).toBeUndefined();
    }

    const layout = fs.readFileSync(
      path.join(targetDir, 'src/components/docs-layout.jsx'),
      'utf8'
    );
    expect(layout).toContain('const SITE_TITLE = "My Docs";');
    expect(layout).not.toContain('{{');
    expect(layout).toContain('rel="icon"');
    expect(layout).toContain("prefixUrl('/favicon.svg')");
    expect(layout).toContain('className="skip-link"');
    expect(layout).toContain('id="main-content"');
    expect(layout).toContain('tabIndex={-1}');
    expect(layout).toContain('revealActiveNavItem');
    expect(layout).toContain('navListRef');

    const notFound = fs.readFileSync(
      path.join(targetDir, 'src/pages/404.jsx'),
      'utf8'
    );
    expect(notFound).toContain('title: Page not found');
    expect(notFound).toContain('DocsLayout');
    expect(notFound).toContain("prefixUrl('/')");
    expect(notFound).toContain('not-found-action');

    const faviconIco = fs.readFileSync(
      path.join(targetDir, 'src/pages/favicon.ico')
    );
    const templateFaviconIco = fs.readFileSync(
      path.join(
        process.cwd(),
        'packages/create-batfish/template/vue-docs/src/pages/favicon.ico'
      )
    );
    expect(faviconIco.equals(templateFaviconIco)).toBe(true);

    const styles = fs.readFileSync(
      path.join(targetDir, 'src/styles.css'),
      'utf8'
    );
    expect(styles).toContain(
      'scroll-padding-top: calc(var(--header-height) + 16px)'
    );
    expect(styles).toContain('.skip-link');
    expect(styles).toContain('min-height: 44px');
    expect(styles).toContain('.docs-nav-link:focus-visible');
    expect(styles).toContain('outline-offset: -2px');
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('.not-found-action');
    expect(styles).not.toContain('.vue-page-note');

    const indexPage = fs.readFileSync(
      path.join(targetDir, 'src/pages/index.md'),
      'utf8'
    );
    expect(indexPage).toContain('title: Introduction');
    expect(
      fs.readFileSync(path.join(targetDir, 'batfish.config.mjs'), 'utf8')
    ).toContain('markdown:');
    expect(
      fs.readFileSync(path.join(targetDir, '.gitignore'), 'utf8')
    ).toContain('_batfish_site');
    expect(
      fs.readFileSync(path.join(targetDir, 'README.md'), 'utf8')
    ).toContain('# My Docs');
  });

  test('supports a custom title and escapes it for JSX', () => {
    const result = scaffoldDocsProject({
      targetDir: path.join(tempRoot, 'custom-docs'),
      siteTitle: "Ray's Docs"
    });
    expect(result.siteTitle).toBe("Ray's Docs");
    const layout = fs.readFileSync(
      path.join(result.targetDir, 'src/components/docs-layout.jsx'),
      'utf8'
    );
    expect(layout).toContain(`const SITE_TITLE = "Ray's Docs";`);
  });

  test('escapes closing script tags and quotes in custom titles', () => {
    const siteTitle = 'Docs </script> "Q" & A';
    for (const framework of ['react', 'vue'] as const) {
      const result = scaffoldDocsProject({
        targetDir: path.join(tempRoot, `special-title-${framework}`),
        siteTitle,
        framework
      });
      const layoutPath =
        framework === 'vue'
          ? 'src/components/docs-layout.vue'
          : 'src/components/docs-layout.jsx';
      const layout = fs.readFileSync(
        path.join(result.targetDir, layoutPath),
        'utf8'
      );
      expect(layout).toContain(
        'const SITE_TITLE = "Docs \\u003c/script> \\"Q\\" & A";'
      );
      expect(layout).not.toContain('const SITE_TITLE = "Docs </script>');
    }
  });

  test('refuses to overwrite a non-empty directory', () => {
    const targetDir = path.join(tempRoot, 'existing');
    fs.mkdirSync(targetDir);
    fs.writeFileSync(path.join(targetDir, 'keep.txt'), 'keep');

    expect(() => scaffoldDocsProject({ targetDir })).toThrow(/not empty/);
    expect(fs.readFileSync(path.join(targetDir, 'keep.txt'), 'utf8')).toBe(
      'keep'
    );
  });

  test('allows scaffolding into an existing empty directory', () => {
    const targetDir = path.join(tempRoot, 'empty-dir');
    fs.mkdirSync(targetDir);
    const result = scaffoldDocsProject({ targetDir });
    expect(result.files).toContain('package.json');
  });

  test('parses CLI arguments', () => {
    expect(parseArgs(['docs', '--title', 'Acme Docs', '--install'])).toEqual({
      directory: 'docs',
      title: 'Acme Docs',
      install: true,
      help: false,
      version: false
    });
    expect(parseArgs(['--title=Acme Docs']).title).toBe('Acme Docs');
    expect(parseArgs(['--title']).error).toMatch(/Missing value/);
    expect(parseArgs(['a', 'b']).error).toMatch(/Unexpected argument/);
    expect(parseArgs(['--unknown']).error).toMatch(/Unknown option/);
  });

  test('runs help and version commands', () => {
    const output: string[] = [];
    const errors: string[] = [];
    const io = {
      cwd: tempRoot,
      stdout: (text: string) => output.push(text),
      stderr: (text: string) => errors.push(text)
    };

    expect(runCli(['--help'], io)).toBe(0);
    expect(output.join('\n')).toContain('npm create @israyyo/batfish@latest');
    expect(errors).toHaveLength(0);

    output.length = 0;
    expect(runCli(['--version'], io)).toBe(0);
    expect(output).toEqual([ownPackageJson.version]);
  });

  test('scaffolds from the CLI and prints next steps', () => {
    const output: string[] = [];
    const errors: string[] = [];
    const code = runCli(['cli-docs', '--title', 'CLI Docs'], {
      cwd: tempRoot,
      stdout: (text: string) => output.push(text),
      stderr: (text: string) => errors.push(text)
    });

    expect(code).toBe(0);
    expect(errors).toHaveLength(0);
    expect(output.join('\n')).toContain(
      'Created a Batfish docs site in cli-docs'
    );
    expect(output.join('\n')).toContain('cd cli-docs');
    expect(output.join('\n')).toContain('npm install');
    expect(output.join('\n')).toContain('npm run dev');
    const layout = fs.readFileSync(
      path.join(tempRoot, 'cli-docs/src/components/docs-layout.jsx'),
      'utf8'
    );
    expect(layout).toContain('const SITE_TITLE = "CLI Docs";');
  });

  test('scaffolds a Vue docs project with SFC layout and example page', () => {
    const targetDir = path.join(tempRoot, 'my-vue-docs');
    const result = scaffoldDocsProject({
      targetDir,
      siteTitle: 'Vue Docs',
      framework: 'vue'
    });

    expect(result.framework).toBe('vue');
    expect(result.files).toContain('src/components/docs-layout.vue');
    expect(result.files).toContain('src/pages/examples/vue-page.vue');
    expect(result.files).toContain('src/pages/examples/tsx-page.tsx');
    expect(result.files).toContain('src/pages/404.vue');
    expect(result.files).toContain('src/pages/index.md');
    expect(result.files).toContain('src/pages/favicon.svg');
    expect(result.files).toContain('src/pages/favicon.ico');
    expect(result.files).toContain('tsconfig.json');
    expect(result.files).toContain('src/env.d.ts');
    expect(result.files).not.toContain('src/components/docs-layout.jsx');

    const tsconfig = JSON.parse(
      fs.readFileSync(path.join(targetDir, 'tsconfig.json'), 'utf8')
    );
    expect(tsconfig.compilerOptions).toMatchObject({
      jsx: 'preserve',
      jsxImportSource: 'vue',
      moduleResolution: 'Bundler',
      strict: true,
      noEmit: true
    });
    expect(tsconfig.include).toEqual(
      expect.arrayContaining([
        'src/**/*.ts',
        'src/**/*.tsx',
        'src/**/*.d.ts',
        'src/**/*.vue'
      ])
    );
    const envDeclarations = fs.readFileSync(
      path.join(targetDir, 'src/env.d.ts'),
      'utf8'
    );
    expect(envDeclarations).toContain("declare module '*.vue'");
    expect(envDeclarations).toContain("declare module '*.svg'");

    const faviconIco = fs.readFileSync(
      path.join(targetDir, 'src/pages/favicon.ico')
    );
    const templateFaviconIco = fs.readFileSync(
      path.join(
        process.cwd(),
        'packages/create-batfish/template/vue-docs/src/pages/favicon.ico'
      )
    );
    expect(faviconIco.equals(templateFaviconIco)).toBe(true);

    const config = fs.readFileSync(
      path.join(targetDir, 'batfish.config.mjs'),
      'utf8'
    );
    expect(config).toContain("framework: 'vue'");
    expect(config).toContain('assetsInclude');
    expect(config).toContain("'svg'");
    expect(config).toContain('docs-layout.vue');

    const packageJson = JSON.parse(
      fs.readFileSync(path.join(targetDir, 'package.json'), 'utf8')
    );
    expect(packageJson.dependencies.vue).toBeDefined();
    expect(packageJson.dependencies['@vue/server-renderer']).toBeDefined();
    for (const dependency of [
      '@vue/babel-plugin-jsx',
      '@vue/compiler-sfc',
      'css-loader',
      'markdown-it',
      'rspack-vue-loader',
      'vue-style-loader'
    ]) {
      expect(packageJson.devDependencies[dependency]).toBeDefined();
    }
    expect(packageJson.dependencies.react).toBeUndefined();
    expect(packageJson.devDependencies.react).toBeUndefined();
    for (const dependency of [
      '@babel/plugin-transform-react-jsx-self',
      '@babel/plugin-transform-react-jsx-source',
      '@babel/preset-react',
      '@mapbox/babel-plugin-transform-jsxtreme-markdown',
      '@mapbox/jsxtreme-markdown-loader',
      '@rspack/plugin-react-refresh',
      'babel-plugin-transform-react-remove-prop-types',
      'react-refresh'
    ]) {
      expect(packageJson.devDependencies[dependency]).toBeUndefined();
    }

    const layout = fs.readFileSync(
      path.join(targetDir, 'src/components/docs-layout.vue'),
      'utf8'
    );
    expect(layout).toContain('const SITE_TITLE = "Vue Docs";');
    expect(layout).not.toContain('{{siteTitle');
    expect(layout).toContain('useBatfishHead');
    expect(layout).toContain('revealActiveNavItem');
    expect(layout).toContain('ref="navList"');
    expect(layout).toContain("rel: 'icon'");
    expect(layout).toContain("prefixUrl('/favicon.svg')");
    expect(layout).toContain('class="skip-link"');
    expect(layout).toContain('id="main-content"');
    expect(layout).toContain('tabindex="-1"');
    expect(layout).toContain("href: '/examples/tsx-page/'");

    const tsxPage = fs.readFileSync(
      path.join(targetDir, 'src/pages/examples/tsx-page.tsx'),
      'utf8'
    );
    expect(tsxPage).toContain('title: TSX page');
    expect(tsxPage).toContain('DocsLayout');
    expect(tsxPage).toContain("prefixUrl('/')");

    const notFound = fs.readFileSync(
      path.join(targetDir, 'src/pages/404.vue'),
      'utf8'
    );
    expect(notFound).toContain('title: Page not found');
    expect(notFound).toContain('DocsLayout');
    expect(notFound).toContain("prefixUrl('/')");
    expect(notFound).toContain('not-found-action');

    const styles = fs.readFileSync(
      path.join(targetDir, 'src/styles.css'),
      'utf8'
    );
    expect(styles).toContain(
      'scroll-padding-top: calc(var(--header-height) + 16px)'
    );
    expect(styles).toContain('.skip-link');
    expect(styles).toContain('min-height: 44px');
    expect(styles).toContain('.docs-nav-link:focus-visible');
    expect(styles).toContain('outline-offset: -2px');
    expect(styles).toContain('prefers-reduced-motion: no-preference');
    expect(styles).toContain('.vue-page-note');
    expect(styles).toContain('.not-found-action');
    expect(styles).toContain('min-height: 44px');
  });

  test('parses Vue CLI framework flags', () => {
    expect(parseArgs(['docs', '--vue']).framework).toBe('vue');
    expect(parseArgs(['docs', '--framework', 'vue']).framework).toBe('vue');
    expect(parseArgs(['docs', '--framework=react']).framework).toBe('react');
    expect(parseArgs(['docs', '--framework=bad']).error).toMatch(
      /invalid value/i
    );
  });

  test('scaffolds a Vue project from the CLI', () => {
    const output: string[] = [];
    const errors: string[] = [];
    const code = runCli(['vue-docs', '--vue', '--title', 'Vue Docs'], {
      cwd: tempRoot,
      stdout: (text: string) => output.push(text),
      stderr: (text: string) => errors.push(text)
    });

    expect(code).toBe(0);
    expect(errors).toHaveLength(0);
    expect(output.join('\n')).toContain(
      'Created a Batfish Vue docs site in vue-docs'
    );
    expect(
      fs.existsSync(
        path.join(tempRoot, 'vue-docs/src/pages/examples/vue-page.vue')
      )
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(tempRoot, 'vue-docs/src/pages/examples/tsx-page.tsx')
      )
    ).toBe(true);
  });

  test('runs dependency installation when --install is provided', () => {
    let installedTarget = '';
    const output: string[] = [];
    const code = runCli(['installed-docs', '--install'], {
      cwd: tempRoot,
      stdout: (text: string) => output.push(text),
      installDependencies: (targetDir: string) => {
        installedTarget = targetDir;
        return true;
      }
    });

    expect(code).toBe(0);
    expect(installedTarget).toBe(path.join(tempRoot, 'installed-docs'));
    expect(output.join('\n')).not.toContain('npm install');
    expect(output.join('\n')).toContain('Installing dependencies...');
  });

  test('reports scaffold errors and invalid options', () => {
    fs.mkdirSync(path.join(tempRoot, 'busy'));
    fs.writeFileSync(path.join(tempRoot, 'busy/file.txt'), 'x');
    const errors: string[] = [];
    const output: string[] = [];

    expect(
      runCli(['busy'], {
        cwd: tempRoot,
        stdout: (text: string) => output.push(text),
        stderr: (text: string) => errors.push(text)
      })
    ).toBe(1);
    expect(errors.join('\n')).toContain('not empty');

    errors.length = 0;
    expect(
      runCli(['--bad-flag'], {
        cwd: tempRoot,
        stdout: (text: string) => output.push(text),
        stderr: (text: string) => errors.push(text)
      })
    ).toBe(2);
    expect(errors.join('\n')).toContain('Unknown option');
  });
});
