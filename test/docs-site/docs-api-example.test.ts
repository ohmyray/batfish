import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDocFiles,
  extractExportsFromSource
} from '../../packages/plugin-docs-api/src/index';

const exampleRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../examples/docs-api'
);

describe('docs-api example', () => {
  test('generated API page matches docs/documentation.yml', () => {
    const files = buildDocFiles(exampleRoot);
    expect(files).toHaveLength(2);
    expect(files.map((file) => file.relativePath).sort()).toEqual([
      'src/pages/api/http-client.md',
      'src/pages/api/notifications.md'
    ]);
    expect(files.every((file) => file.changed === false)).toBe(true);
  });

  test('source comments produce documented, deprecated, and internal entries', () => {
    const source = fs.readFileSync(
      path.join(exampleRoot, 'src/lib/notifications.ts'),
      'utf8'
    );
    const entries = extractExportsFromSource(
      'src/lib/notifications.ts',
      source
    );
    const byName = new Map(entries.map((entry) => [entry.exportName, entry]));

    expect(byName.get('notify')).toMatchObject({
      kind: 'function',
      internal: false
    });
    expect(byName.get('formatNotificationBatch')).toMatchObject({
      kind: 'function',
      deprecated: expect.any(String)
    });
    expect(byName.get('renderTemplate')).toMatchObject({
      kind: 'function',
      internal: true
    });
    expect(byName.get('NotificationChannel')).toMatchObject({
      kind: 'enum'
    });
    expect(byName.get('NotificationOptions')).toMatchObject({
      kind: 'interface'
    });

    const page = fs.readFileSync(
      path.join(exampleRoot, 'src/pages/api/notifications.md'),
      'utf8'
    );
    expect(page).toContain('### `notify`');
    expect(page).toContain('**Deprecated:**');
    expect(page).not.toContain('renderTemplate');
  });
});
