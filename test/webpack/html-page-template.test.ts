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

  test('ships a marked fallback icon that prevents /favicon.ico requests', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain(
      '<link rel="icon" href="data:," data-batfish-vue-head="">'
    );
  });

  test('removes fallback head tags when the page adds its own', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain('function syncHeadFallbacks()');
    expect(template).toContain(
      `'head meta[name="viewport"][data-batfish-vue-head]'`
    );
    expect(template).toContain(
      `'head link[rel~="icon"][data-batfish-vue-head]'`
    );
    expect(template).toContain('new MutationObserver(syncHeadFallbacks)');
  });

  test('shows and clears the development compile-error overlay', () => {
    const template = fs.readFileSync(templatePath, 'utf8');
    expect(template).toContain("source.addEventListener('overlay'");
    expect(template).toContain('function showDevError(data)');
    expect(template).toContain('function clearDevError()');
    expect(template).toContain("overlay.setAttribute('role', 'alertdialog')");
    expect(template).toContain('message.textContent = String(error.message');
    expect(template).toContain(
      'html.batfish-dev-error .batfish-route-progress'
    );
    expect(template).toContain('clearDevError();\n            reloadForRoutes');
    expect(template).toContain(
      'clearDevError();\n            if (typeof window.__batfishHmrHandler'
    );
  });
});
