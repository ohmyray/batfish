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

    const layout = fs.readFileSync(
      path.join(targetDir, 'src/components/docs-layout.jsx'),
      'utf8'
    );
    expect(layout).toContain('const SITE_TITLE = "My Docs";');
    expect(layout).not.toContain('{{');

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
    expect(result.files).toContain('src/pages/index.md');
    expect(result.files).not.toContain('src/components/docs-layout.jsx');

    const config = fs.readFileSync(
      path.join(targetDir, 'batfish.config.mjs'),
      'utf8'
    );
    expect(config).toContain("framework: 'vue'");
    expect(config).toContain('docs-layout.vue');

    const packageJson = JSON.parse(
      fs.readFileSync(path.join(targetDir, 'package.json'), 'utf8')
    );
    expect(packageJson.dependencies.vue).toBeDefined();
    expect(packageJson.dependencies['@vue/server-renderer']).toBeDefined();
    expect(packageJson.devDependencies['vue-loader']).toBeDefined();
    expect(packageJson.devDependencies['@vue/compiler-sfc']).toBeDefined();
    expect(packageJson.dependencies.react).toBeUndefined();

    const layout = fs.readFileSync(
      path.join(targetDir, 'src/components/docs-layout.vue'),
      'utf8'
    );
    expect(layout).toContain('const SITE_TITLE = "Vue Docs";');
    expect(layout).not.toContain('{{siteTitle');
    expect(layout).toContain('useBatfishHead');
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
