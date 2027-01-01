import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const templatePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../packages/webpack/src/templates/html-page.ejs'
);

describe('dev HTML template', () => {
  test('closes the live reload stream on pagehide and reconnects after a bfcache restore', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain(
      "window.addEventListener('pagehide', disconnect)"
    );
    expect(template).toContain('if (event.persisted) connect()');
    expect(template).toContain('source.close()');
  });

  test('marks the default viewport meta so Vue head updates replace it', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1" data-batfish-vue-head="">'
    );
  });

  test('removes the fallback viewport meta when the page adds its own', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain('function syncViewportMeta()');
    expect(template).toContain(
      `'head meta[name="viewport"][data-batfish-vue-head]'`
    );
    expect(template).toContain('new MutationObserver(syncViewportMeta)');
  });
});
