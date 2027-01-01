import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BatfishDocsApi,
  collectDocumentationFiles,
  docsApiPlugin,
  extractExportsFromSource,
  buildDocFiles,
  generateDocs,
  loadDocumentationConfig,
  formatMarkdownText,
  parseJsDoc
} from '../../packages/plugin-docs-api/src/index';
import { renderEntry } from '../../packages/plugin-docs-api/src/render';
import { createApp } from '../../packages/core/src/cordis/index';

const sampleSource = `
/**
 * Greets a user.
 *
 * Extra details keep their Markdown:
 *
 * - first item
 * - second item
 *
 * @param {string} [name=world] - Name to greet.
 * @param count - Repetition count.
 * @returns {string} Greeting text.
 * @throws {Error} When count is negative.
 * @example
 * \`\`\`ts
 * greet('Ada');
 * \`\`\`
 */
export function greet(name = 'world', count = 1): string {
  return name.repeat(count);
}

/**
 * Overloaded helper.
 *
 * @param input - Input value.
 * @returns {string} Formatted value.
 */
export function format(input: string): string;
export function format(input: number): string;
export function format(input: string | number): string {
  return String(input);
}

/** Local helper exported by specifier. */
function localHelper(): void {}

export { localHelper };

/**
 * Package name.
 * @name displayName
 */
export const aliasName = 'value';

export interface Options {
  /** Enable the feature. */
  enabled?: boolean;
  /** Optional label. */
  label?: string;
}

/** @internal */
export function hiddenHelper(): void {}

export default greet;
`;

describe('parseJsDoc', () => {
  test('parses description, params, returns, throws, example, and @name', () => {
    const doc = parseJsDoc(
      `*\n * Does work.\n *\n * More details.\n *\n * @param {BatfishConfigInput} [rawConfig={}] - Config input.\n * @param projectDirectory - Project root.\n * @returns {Promise<string>} Resolved path.\n * @throws {Error} When config is invalid.\n * @example\n * \`\`\`ts\n * run({});\n * \`\`\`\n * @name runTask\n * @internal\n `
    );
    expect(doc.description).toBe('Does work.\n\nMore details.');
    expect(doc.params).toEqual([
      {
        name: 'rawConfig',
        type: 'BatfishConfigInput',
        description: 'Config input.',
        optional: true
      },
      {
        name: 'projectDirectory',
        type: undefined,
        description: 'Project root.',
        optional: false
      }
    ]);
    expect(doc.returns).toEqual({
      type: 'Promise<string>',
      description: 'Resolved path.'
    });
    expect(doc.throws).toEqual(['`Error` — When config is invalid.']);
    expect(doc.examples).toEqual(['```ts\nrun({});\n```']);
    expect(doc.name).toBe('runTask');
    expect(doc.internal).toBe(true);
  });

  test('converts inline links and keeps @ lines inside fenced examples', () => {
    const doc = parseJsDoc(`*
 * Uses {@link routeTo} for navigation.
 *
 * @example
 * \`\`\`ts
 * @decorator
 * const value = 1;
 * \`\`\`
 `);
    expect(doc.description).toBe('Uses `routeTo` for navigation.');
    expect(doc.examples[0]).toContain('@decorator');
  });
});

describe('formatMarkdownText', () => {
  test('joins wrapped prose while preserving lists and code fences', () => {
    expect(
      formatMarkdownText(
        'Wrapped line\ncontinues here.\n\n- one\n- two\n\n```ts\nconst a = 1;\n```'
      )
    ).toBe(
      'Wrapped line continues here.\n\n- one\n- two\n\n```ts\nconst a = 1;\n```'
    );
  });
});

describe('extractExportsFromSource', () => {
  test('extracts documented functions, overloads, types, variables, and specifiers', () => {
    const entries = extractExportsFromSource('sample.ts', sampleSource);
    const byName = new Map(entries.map((entry) => [entry.exportName, entry]));

    expect(Array.from(byName.keys())).toEqual([
      'greet',
      'format',
      'localHelper',
      'aliasName',
      'Options',
      'hiddenHelper'
    ]);

    const greet = byName.get('greet');
    expect(greet).toMatchObject({
      kind: 'function',
      name: 'greet',
      internal: false
    });
    expect(greet?.kind === 'function' && greet.signatures).toEqual([
      "greet(name = 'world', count = 1): string"
    ]);
    expect(greet?.params).toHaveLength(2);
    expect(greet?.examples).toHaveLength(1);

    const format = byName.get('format');
    expect(format?.kind === 'function' && format.signatures).toEqual([
      'format(input: string): string',
      'format(input: number): string'
    ]);

    expect(byName.get('localHelper')).toMatchObject({
      kind: 'function',
      name: 'localHelper'
    });
    expect(byName.get('aliasName')).toMatchObject({
      kind: 'variable',
      name: 'displayName',
      initializer: "'value'"
    });
    expect(byName.get('Options')).toMatchObject({
      kind: 'interface',
      members: [
        {
          name: 'enabled?',
          type: 'boolean',
          description: 'Enable the feature.'
        },
        {
          name: 'label?',
          type: 'string',
          description: 'Optional label.'
        }
      ]
    });
    expect(byName.get('hiddenHelper')?.internal).toBe(true);
  });

  test('extracts documented object literal properties', () => {
    const entries = extractExportsFromSource(
      'paths.ts',
      `/**
 * Runtime paths.
 */
export const paths = Object.freeze({
  /** Public directory. */
  publicDirectory: join(root, 'public'),
  /** Template file. */
  templatePath: join(root, 'template.ejs')
});
`
    );
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry.kind).toBe('variable');
    if (entry.kind === 'variable') {
      expect(entry.properties).toEqual([
        {
          name: 'publicDirectory',
          value: "join(root, 'public')",
          description: 'Public directory.'
        },
        {
          name: 'templatePath',
          value: "join(root, 'template.ejs')",
          description: 'Template file.'
        }
      ]);
    }
  });
});

describe('renderEntry', () => {
  test('renders function signatures, metadata, and examples', () => {
    const entries = extractExportsFromSource('sample.ts', sampleSource);
    const greet = entries.find((entry) => entry.name === 'greet');
    expect(greet).toBeDefined();
    const markdown = renderEntry(greet!);
    expect(markdown).toContain('### `greet`');
    expect(markdown).toContain('**Parameters**');
    expect(markdown).toContain('`name` (`string`) *optional* — Name to greet.');
    expect(markdown).toContain('**Returns** `string` — Greeting text.');
    expect(markdown).toContain('`Error` — When count is negative.');
    expect(markdown).toContain("greet('Ada');");
  });
});

describe('generateDocs', () => {
  test('generates configured pages, supports include filters, and checks staleness', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-docs-'));
    try {
      fs.mkdirSync(path.join(root, 'src/pages'), { recursive: true });
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'src/mod.ts'),
        `/**
 * Say hello.
 *
 * @param name - Person name.
 * @returns {string} Greeting.
 */
export function hello(name: string): string { return name; }

/**
 * Internal helper.
 * @internal
 */
export function internal(): void {}

/** Goodbye. */
export function bye(): void {}
`
      );
      fs.writeFileSync(
        path.join(root, 'docs/documentation.yml'),
        `toc:
  - name: Demo API
    page: demo
    output: docs/api/demo.md
    description: |
      Generated demo page.
    sections:
      - title: Functions
        description: Public helpers.
        source:
          - file: src/mod.ts
            include:
              - hello
              - bye
`
      );

      const files = buildDocFiles(root);
      expect(files).toHaveLength(1);
      expect(files[0].relativePath).toBe('docs/api/demo.md');
      expect(files[0].changed).toBe(true);
      expect(files[0].content).toContain('# Demo API');
      expect(files[0].content).toContain('### `hello`');
      expect(files[0].content).toContain('### `bye`');
      expect(files[0].content).not.toContain('internal');

      expect(generateDocs({ root, check: true }).stale).toEqual([
        'docs/api/demo.md'
      ]);
      generateDocs({ root });
      expect(fs.existsSync(path.join(root, 'docs/api/demo.md'))).toBe(true);
      expect(generateDocs({ root, check: true }).stale).toEqual([]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('Windows CRLF line endings', () => {
  test('normalizes CRLF sources and existing generated files without stale diffs', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-docs-crlf-'));
    try {
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'src-mod.ts'),
        [
          '/**',
          ' * Greets from Windows.',
          ' *',
          ' * @param name - Person name.',
          ' * @returns {string} Greeting.',
          ' */',
          'export function greet(name: string): string {',
          '  return name;',
          '}',
          ''
        ].join('\r\n')
      );
      fs.writeFileSync(
        path.join(root, 'docs/documentation.yml'),
        [
          'toc:',
          '  - name: Windows CRLF Demo',
          '    page: crlf-demo',
          '    output: docs/api/crlf-demo.md',
          '    sections:',
          '      - title: Functions',
          '        source: src-mod.ts',
          ''
        ].join('\r\n')
      );

      const direct = extractExportsFromSource(
        'src-mod.ts',
        '/**\r\n * Direct helper.\r\n */\r\nexport function direct(): void {}\r\n'
      );
      expect(direct[0].kind).toBe('function');
      expect(direct[0].kind === 'function' && direct[0].signatures).toEqual([
        'direct(): void'
      ]);

      const files = buildDocFiles(root);
      const generated = files[0].content;
      expect(generated).not.toContain('\r');
      expect(generated).toContain('Greets from Windows.');
      expect(generated).toContain('greet(name: string): string');
      expect(generateDocs({ root }).stale).toEqual(['docs/api/crlf-demo.md']);

      const outputPath = path.join(root, 'docs/api/crlf-demo.md');
      fs.writeFileSync(outputPath, generated.replace(/\n/g, '\r\n'));
      expect(generateDocs({ root, check: true }).stale).toEqual([]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('Windows path compatibility', () => {
  test('normalizes backslash output paths and rejects Windows absolute paths', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-docs-win-'));
    try {
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'src-mod.ts'),
        `/** Win helper. */
export function winHelper(): void {}
`
      );
      const configPath = path.join(root, 'docs/documentation.yml');
      const writeConfig = (output: string) => {
        fs.writeFileSync(
          configPath,
          `toc:
  - name: Win Demo
    page: win-demo
    output: '${output}'
    sections:
      - title: Functions
        source: src-mod.ts
`
        );
      };

      writeConfig('docs\\api\\win-demo.md');
      const files = buildDocFiles(root);
      expect(files[0].relativePath).toBe('docs/api/win-demo.md');
      expect(files[0].absolutePath).toBe(
        path.resolve(root, 'docs/api/win-demo.md')
      );
      expect(generateDocs({ root }).stale).toEqual(['docs/api/win-demo.md']);
      expect(generateDocs({ root, check: true }).stale).toEqual([]);

      writeConfig('C:\\temp\\win-demo.md');
      expect(() => loadDocumentationConfig(configPath)).toThrow(
        /relative path inside the repository/
      );

      writeConfig('\\\\server\\share\\win-demo.md');
      expect(() => loadDocumentationConfig(configPath)).toThrow(
        /relative path inside the repository/
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('docsApiPlugin', () => {
  test('runs as a Cordis service, validates config, and emits generated events', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-docs-plugin-'));
    try {
      fs.mkdirSync(path.join(root, 'src/pages'), { recursive: true });
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'src/mod.ts'),
        `/**
 * Add two numbers.
 *
 * @param a - First value.
 * @param b - Second value.
 * @returns {number} Sum.
 */
export function add(a: number, b: number): number {
  return a + b;
}
`
      );
      fs.writeFileSync(
        path.join(root, 'docs/documentation.yml'),
        `toc:
  - name: Plugin Demo
    page: plugin-demo
    output: docs/api/plugin-demo.md
    sections:
      - title: Functions
        source: src/mod.ts
`
      );
      const callbacks: string[] = [];
      const listenerPlugin = {
        name: 'docs-event-listener',
        apply(ctx: any) {
          ctx.on('batfish/docs-api/generated', (event: any) => {
            callbacks.push(
              `${event.changed}:${event.result.files[0].relativePath}`
            );
          });
        }
      };
      const app = createApp({
        projectDirectory: root,
        rawConfig: {},
        validationOptions: { prepareTemporaryDirectory: false },
        plugins: [
          listenerPlugin,
          {
            plugin: docsApiPlugin,
            config: { root }
          }
        ]
      });
      await app.ready;
      const output = fs.readFileSync(
        path.join(root, 'docs/api/plugin-demo.md'),
        'utf8'
      );
      expect(output).toContain('### `add`');
      expect(output).toContain('First value.');
      expect(callbacks).toEqual(['true:docs/api/plugin-demo.md']);
      expect(app.ctx.batfishDocsApi).toBeInstanceOf(BatfishDocsApi);
      expect(app.ctx.batfishDocsApi.root).toBe(root);
      expect(app.ctx.batfishDocsApi.lastResult?.files[0].relativePath).toBe(
        'docs/api/plugin-demo.md'
      );
      expect(app.ctx.batfishConfig.command).toBeUndefined();

      await app.ctx.batfishDocsApi.generate();
      expect(callbacks).toHaveLength(2);
      expect(callbacks[1]).toBe('false:docs/api/plugin-demo.md');
      expect(
        collectDocumentationFiles(
          root,
          path.join(root, 'docs/documentation.yml')
        ).sort()
      ).toEqual(
        [
          path.join(root, 'docs/documentation.yml'),
          path.join(root, 'src/mod.ts')
        ].sort()
      );

      fs.writeFileSync(
        path.join(root, 'src/mod.ts'),
        `/** @internal */
export function add(a: number, b: number): number {
  return a + b;
}
`
      );
      const staleApp = createApp({
        projectDirectory: root,
        rawConfig: {},
        validationOptions: { prepareTemporaryDirectory: false },
        plugins: [
          {
            plugin: docsApiPlugin,
            config: { root, check: true }
          }
        ]
      });
      await expect(staleApp.ready).rejects.toThrow(
        'docs/api/plugin-demo.md out of date'
      );

      const invalidApp = createApp({
        projectDirectory: root,
        rawConfig: {},
        validationOptions: { prepareTemporaryDirectory: false },
        plugins: [
          {
            plugin: docsApiPlugin,
            config: { root, onGenerated: () => {} }
          }
        ]
      });
      await expect(invalidApp.ready).rejects.toThrow(
        'Unknown docsApiPlugin option "onGenerated"'
      );

      await app.dispose();
      await staleApp.dispose();
      await invalidApp.dispose();
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('docsApiPlugin watch mode', () => {
  test('regenerates docs when a watched source file changes and disposes cleanly', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-docs-watch-'));
    try {
      fs.mkdirSync(path.join(root, 'src/pages'), { recursive: true });
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      const sourcePath = path.join(root, 'src/mod.ts');
      const writeSource = (description: string) => {
        fs.writeFileSync(
          sourcePath,
          `/**
 * ${description}
 */
export function greet(): string {
  return 'hello';
}
`
        );
      };
      writeSource('Initial description.');
      fs.writeFileSync(
        path.join(root, 'docs/documentation.yml'),
        `toc:
  - name: Watch Demo
    page: watch-demo
    output: docs/api/watch-demo.md
    sections:
      - title: Functions
        source: src/mod.ts
`
      );
      const app = createApp({
        projectDirectory: root,
        rawConfig: {},
        validationOptions: { prepareTemporaryDirectory: false },
        plugins: [
          {
            plugin: docsApiPlugin,
            config: { root, watch: true }
          }
        ]
      });
      await app.ready;
      const outputPath = path.join(root, 'docs/api/watch-demo.md');
      expect(fs.readFileSync(outputPath, 'utf8')).toContain(
        'Initial description.'
      );

      // Give fs.watch a moment to establish its watcher before editing.
      await new Promise((resolve) => setTimeout(resolve, 200));
      writeSource('Updated description.');
      const deadline = Date.now() + 3000;
      while (
        Date.now() < deadline &&
        !fs.readFileSync(outputPath, 'utf8').includes('Updated description.')
      ) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(fs.readFileSync(outputPath, 'utf8')).toContain(
        'Updated description.'
      );
      await app.dispose();
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
