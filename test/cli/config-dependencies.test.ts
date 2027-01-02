import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  collectConfigDependencies,
  extractConfigImportSpecifiers,
  resolveConfigImport
} from '../../packages/cli/src/config-dependencies';

describe('config module dependencies', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-config-deps-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('extracts static, re-exported, dynamic, and CommonJS specifiers', () => {
    const source = `import fs from 'node:fs';
import './side-effect.ts';
import type { Thing } from "./types.ts";
import { a as b } from '../shared/a.js';
import * as ns from './ns.mjs';
export { x } from './reexport.ts';
export * from './star.ts';
export * as ns2 from './star2.ts';
const cjs = require('./legacy.cjs');
const dynamic = await import('./dynamic.ts');
const templated = await import(\`./templated.mjs\`);
const interpolated = await import(\`./\${name}.ts\`);
const text = "import './fake-string.ts' require('./fake2.cjs')";
const regex = /import\\('\\.\\/fake-regex\\.ts'\\)/;
// import './fake-comment.ts';
/* import './fake-block.ts'; */
export const value = 1;
`;
    expect(extractConfigImportSpecifiers(source)).toEqual([
      'node:fs',
      './side-effect.ts',
      './types.ts',
      '../shared/a.js',
      './ns.mjs',
      './reexport.ts',
      './star.ts',
      './star2.ts',
      './legacy.cjs',
      './dynamic.ts',
      './templated.mjs'
    ]);
  });

  test('collects local dependencies recursively and ignores packages', () => {
    const configPath = path.join(root, 'batfish.config.ts');
    const helperPath = path.join(root, 'helper.ts');
    const nestedPath = path.join(root, 'nested.mjs');
    const dataPath = path.join(root, 'data.json');
    const dirPath = path.join(root, 'dir');
    const dirIndexPath = path.join(dirPath, 'index.ts');
    const ignoredPath = path.join(
      root,
      'node_modules',
      'local-pkg',
      'index.js'
    );
    fs.mkdirSync(path.dirname(ignoredPath), { recursive: true });
    fs.mkdirSync(dirPath, { recursive: true });
    fs.writeFileSync(ignoredPath, 'export default {};\n');
    fs.writeFileSync(dataPath, '{"title":"demo"}\n');
    fs.writeFileSync(nestedPath, 'export default 1;\n');
    fs.writeFileSync(
      helperPath,
      "import nested from './nested.mjs';\nexport default nested;\n"
    );
    fs.writeFileSync(dirIndexPath, 'export const value = 1;\n');
    fs.writeFileSync(
      configPath,
      `import helper from './helper';
import data from './data.json';
import { value } from './dir';
import pkg from 'some-package';
import ignored from './node_modules/local-pkg/index.js';
export default () => ({ helper, data, value, pkg, ignored });
`
    );

    const dependencies = collectConfigDependencies(configPath);
    expect(dependencies).toEqual(
      expect.arrayContaining([helperPath, nestedPath, dataPath, dirIndexPath])
    );
    expect(dependencies).toHaveLength(4);
    expect(dependencies).not.toContain(configPath);
    expect(dependencies).not.toContain(ignoredPath);
  });

  test('returns candidate paths for missing local imports', () => {
    const configPath = path.join(root, 'batfish.config.mjs');
    expect(resolveConfigImport(configPath, './missing.ts')).toEqual([
      path.join(root, 'missing.ts')
    ]);
    const extensionless = resolveConfigImport(configPath, './missing-helper');
    expect(extensionless).toEqual(
      expect.arrayContaining([
        path.join(root, 'missing-helper'),
        path.join(root, 'missing-helper.ts'),
        path.join(root, 'missing-helper.mjs'),
        path.join(root, 'missing-helper', 'index.ts')
      ])
    );
    expect(
      resolveConfigImport(configPath, './node_modules/pkg/index.js')
    ).toEqual([]);
    expect(resolveConfigImport(configPath, 'some-package')).toEqual([]);
  });
});
