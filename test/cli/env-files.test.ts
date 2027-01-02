import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getEnvFileNames,
  loadEnvFiles,
  readEnvFiles
} from '../../packages/core/src/env-files';

describe('env files', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-env-files-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test.each(['development', 'production'])(
    'loads %s env files in Bun-compatible precedence order',
    (mode) => {
      fs.writeFileSync(
        path.join(root, '.env'),
        'A=base\nB=base\nC=base\nD=base\n'
      );
      fs.writeFileSync(
        path.join(root, '.env.development'),
        'B=development\nC=mode\nD=mode\n'
      );
      fs.writeFileSync(
        path.join(root, '.env.production'),
        'B=production\nC=mode\nD=mode\n'
      );
      fs.writeFileSync(path.join(root, '.env.local'), 'C=local\nD=local\n');
      fs.writeFileSync(
        path.join(root, '.env.development.local'),
        'D=dev-local\n'
      );
      fs.writeFileSync(
        path.join(root, '.env.production.local'),
        'D=prod-local\n'
      );

      const env: NodeJS.ProcessEnv = {};
      const fileEnv = loadEnvFiles(root, { mode, env });

      expect(env).toEqual({
        A: 'base',
        B: mode,
        C: 'local',
        D: `${mode === 'development' ? 'dev' : 'prod'}-local`
      });
      expect(fileEnv).toEqual(env);
      expect(getEnvFileNames(mode)).toEqual([
        '.env',
        `.env.${mode}`,
        '.env.local',
        `.env.${mode}.local`
      ]);
    }
  );

  test('preserves existing process environment variables and strips a BOM', () => {
    fs.writeFileSync(
      path.join(root, '.env'),
      '\uFEFF# comment\nEXISTING=from-file\nFROM_FILE="hello world"\nEMPTY=\n'
    );
    const env: NodeJS.ProcessEnv = { EXISTING: 'from-process' };
    loadEnvFiles(root, { mode: 'development', env });
    expect(env).toEqual({
      EXISTING: 'from-process',
      FROM_FILE: 'hello world',
      EMPTY: ''
    });
  });

  test('ignores missing env files', () => {
    expect(readEnvFiles(root, 'development')).toEqual({});
    expect(readEnvFiles(path.join(root, 'missing'), 'production')).toEqual({});
  });
});
