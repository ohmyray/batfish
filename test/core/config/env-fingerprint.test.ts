import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Context } from 'cordis';
import BatfishConfigService from '../../../packages/core/src/cordis/services/config';
import {
  computeEnvFingerprint,
  getConfigEnvFingerprint,
  getEnvModeForCommand,
  setConfigEnvFingerprint
} from '../../../packages/core/src/config/env-fingerprint';

describe('env fingerprint', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-env-fingerprint-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('changes when env files change and ignores unrelated process variables', () => {
    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=one\n');
    const first = computeEnvFingerprint(root, 'production', {});
    expect(computeEnvFingerprint(root, 'production', { OTHER: 'x' })).toBe(
      first
    );

    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=two\n');
    const updated = computeEnvFingerprint(root, 'production', {});
    expect(updated).not.toBe(first);
    expect(computeEnvFingerprint(root, 'production', {})).toBe(updated);

    fs.rmSync(path.join(root, '.env'));
    expect(computeEnvFingerprint(root, 'production', {})).not.toBe(updated);
  });

  test('uses process overrides for keys provided by env files', () => {
    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=file\n');
    const fromFile = computeEnvFingerprint(root, 'production', {});
    const overridden = computeEnvFingerprint(root, 'production', {
      SITE_LABEL: 'process'
    });
    expect(overridden).not.toBe(fromFile);

    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=changed-file\n');
    expect(
      computeEnvFingerprint(root, 'production', { SITE_LABEL: 'process' })
    ).toBe(overridden);
  });

  test('separates development and production env files', () => {
    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=base\n');
    fs.writeFileSync(
      path.join(root, '.env.development'),
      'SITE_LABEL=development\n'
    );
    fs.writeFileSync(
      path.join(root, '.env.production'),
      'SITE_LABEL=production\n'
    );
    const development = computeEnvFingerprint(root, 'development', {});
    const production = computeEnvFingerprint(root, 'production', {});
    expect(development).not.toBe(production);
    expect(getEnvModeForCommand('start')).toBe('development');
    expect(getEnvModeForCommand('build')).toBe('production');
    expect(getEnvModeForCommand()).toBe('production');
  });

  test('returns a stable fingerprint for malformed env files', () => {
    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL="unterminated\n');
    const broken = computeEnvFingerprint(root, 'production', {});
    expect(broken).toMatch(/^[a-f0-9]{64}$/);
    expect(computeEnvFingerprint(root, 'production', {})).toBe(broken);

    fs.writeFileSync(path.join(root, '.env'), 'SITE_LABEL=valid\n');
    expect(computeEnvFingerprint(root, 'production', {})).not.toBe(broken);
  });

  test('attaches the fingerprint to the config and its asset clone', () => {
    const projectDirectory = path.join(root, 'project');
    fs.mkdirSync(path.join(projectDirectory, 'src/pages'), { recursive: true });
    fs.writeFileSync(path.join(projectDirectory, '.env'), 'SITE_LABEL=one\n');
    fs.writeFileSync(
      path.join(projectDirectory, '.env.development'),
      'SITE_LABEL=development\n'
    );
    fs.writeFileSync(
      path.join(projectDirectory, '.env.production'),
      'SITE_LABEL=production\n'
    );

    const start = new BatfishConfigService(new Context(), {
      projectDirectory,
      command: 'start'
    });
    expect(start.envFingerprint).toBe(
      computeEnvFingerprint(projectDirectory, 'development')
    );
    expect(getConfigEnvFingerprint(start.config)).toBe(start.envFingerprint);
    expect(getConfigEnvFingerprint(start.assetsConfig)).toBe(
      start.envFingerprint
    );
    expect(start.assetsConfig).not.toBe(start.config);

    const build = new BatfishConfigService(new Context(), {
      projectDirectory,
      command: 'build'
    });
    expect(build.envFingerprint).toBe(
      computeEnvFingerprint(projectDirectory, 'production')
    );
    expect(build.envFingerprint).not.toBe(start.envFingerprint);

    const unattached: any = {};
    expect(getConfigEnvFingerprint(unattached)).toBe('');
    setConfigEnvFingerprint(unattached, 'custom-fingerprint');
    expect(getConfigEnvFingerprint(unattached)).toBe('custom-fingerprint');
  });
});
