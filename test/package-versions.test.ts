import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');

function readPackage(relativePath: string) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

describe('workspace package versions', () => {
  const rootPackage = readPackage('package.json');
  const packagePaths = [
    'packages/types/package.json',
    'packages/webpack/package.json',
    'packages/core/package.json',
    'packages/cli/package.json',
    'packages/plugin-docs-api/package.json',
    'packages/create-batfish/package.json'
  ];

  test('all workspace packages share the root version', () => {
    for (const packagePath of packagePaths) {
      expect(readPackage(packagePath).version).toBe(rootPackage.version);
    }
  });

  test('workspace dependencies pin the same version', () => {
    const packageNames = new Set(
      packagePaths.map((packagePath) => readPackage(packagePath).name)
    );
    const manifests = [rootPackage, ...packagePaths.map(readPackage)];
    for (const manifest of manifests) {
      for (const dependenciesField of [
        'dependencies',
        'optionalDependencies',
        'peerDependencies'
      ]) {
        const dependencies = manifest[dependenciesField] || {};
        for (const [name, version] of Object.entries(dependencies)) {
          const normalizedVersion =
            typeof version === 'string' && version.startsWith('workspace:')
              ? version.slice('workspace:'.length)
              : version;
          if (
            packageNames.has(name) &&
            normalizedVersion !== rootPackage.version
          ) {
            throw new Error(
              `${manifest.name} pins ${name}@${version}, expected ${rootPackage.version}`
            );
          }
        }
      }
    }
  });
});
