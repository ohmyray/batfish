'use strict';

import fs from 'fs';
import path from 'path';
import { parseCli } from '../packages/cli/src/index';

describe('CLI package entry', () => {
  test('exports parseCli without executing the CLI', () => {
    expect(parseCli(['build', '--stats'])).toMatchObject({
      input: ['build'],
      flags: { stats: true }
    });
  });

  test('exposes the executable as a separate bin subpath', () => {
    const packageJson = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, '../packages/cli/package.json'),
        'utf8'
      )
    );
    expect(packageJson.exports['./bin']).toEqual({
      types: './dist/bin.d.ts',
      default: './dist/bin.js'
    });
    const binShim = fs.readFileSync(
      path.join(__dirname, '../packages/cli/src/bin-shim.ts'),
      'utf8'
    );
    expect(binShim).toContain("import '@israyyo/batfish-cli/bin'");
    expect(binShim).not.toContain("import '@israyyo/batfish-cli';");
  });
});
