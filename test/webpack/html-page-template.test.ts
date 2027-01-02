import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const templatePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../packages/webpack/src/templates/html-page.ejs'
);

// Windows checkouts may use CRLF; assertions target the template source, not
// the platform line ending.
function readTemplate(): string {
  return fs.readFileSync(templatePath, 'utf8').replace(/\r\n?/g, '\n');
}

describe('dev HTML template', () => {
  test('closes the live reload stream on pagehide and reconnects after a bfcache restore', () => {
    const template = readTemplate();
    expect(template).toContain(
      "window.addEventListener('pagehide', disconnect)"
    );
    expect(template).toContain('if (event.persisted) connect()');
    expect(template).toContain('source.close()');
  });

  test('reloads the page after reconnecting to a restarted dev server', () => {
    const template = readTemplate();
    expect(template).toContain("source.addEventListener('server'");
    expect(template).toContain('knownServerInstance !== instanceId');
    expect(template).toContain('window.location.reload();');
  });

  test('resumes the live reload stream with the last seen event id', () => {
    const template = readTemplate();
    expect(template).toContain("var lastEventId = '';");
    expect(template).toContain('function rememberEventId(event)');
    expect(template).toContain(
      "reloadUrl += '?since=' + encodeURIComponent(lastEventId)"
    );
    expect(template).toContain(
      "source.addEventListener('hmr', function (event) {\n            rememberEventId(event);"
    );
    expect(template).toContain(
      "source.addEventListener('server', function (event) {\n            clearDisconnectNotice();\n            rememberEventId(event);"
    );
  });

  test('marks the default viewport meta so Vue head updates replace it', () => {
    const template = readTemplate();
    expect(template).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1" data-batfish-vue-head="">'
    );
  });

  test('ships a marked fallback icon that prevents /favicon.ico requests', () => {
    const template = readTemplate();
    expect(template).toContain(
      '<link rel="icon" href="data:," data-batfish-vue-head="">'
    );
  });

  test('removes fallback head tags when the page adds its own', () => {
    const template = readTemplate();
    expect(template).toContain('function syncHeadFallbacks()');
    expect(template).toContain(
      `'head meta[name="viewport"][data-batfish-vue-head]'`
    );
    expect(template).toContain(
      `'head link[rel~="icon"][data-batfish-vue-head]'`
    );
    expect(template).toContain('new MutationObserver(syncHeadFallbacks)');
  });

  test('marks the Batfish stylesheet link and only cache-busts managed links', () => {
    const template = readTemplate();
    expect(template).toContain('data-batfish-stylesheet');
    expect(template).toContain(
      `'link[rel="stylesheet"][data-batfish-stylesheet]'`
    );
    expect(template).not.toContain(
      `document.querySelectorAll('link[rel="stylesheet"]')`
    );
  });

  test('notifies clients when the dev compile-error overlay becomes visible or clears', () => {
    const template = readTemplate();
    expect(template).toContain('function notifyDevOverlay(visible)');
    expect(template).toContain("new CustomEvent('batfish:dev-overlay'");
    expect(template).toContain('detail: { visible: visible }');
    expect(template).toContain(
      'if (existing && existing.parentNode) existing.parentNode.removeChild(existing);\n          notifyDevOverlay(false);'
    );
    expect(template).toContain(
      '} catch (error) {}\n          notifyDevOverlay(true);\n        }'
    );
  });

  test('shows and clears the development compile-error overlay', () => {
    const template = readTemplate();
    expect(template).toContain("source.addEventListener('overlay'");
    expect(template).toContain('function showDevError(data)');
    expect(template).toContain('function clearDevError()');
    expect(template).toContain("overlay.setAttribute('role', 'alertdialog')");
    expect(template).toContain('message.textContent = String(error.message');
    expect(template).toContain(
      'html.batfish-dev-error .batfish-route-progress'
    );
    // HMR/reload events must not clear the overlay on their own: the server
    // sends explicit overlay updates, so stylesheet errors stay visible while
    // a JavaScript hot update is applied underneath.
    expect(template).not.toContain(
      'clearDevError();\n            reloadForRoutes(data.routes);'
    );
    expect(template).not.toContain(
      'clearDevError();\n            if (typeof window.__batfishHmrHandler'
    );
    expect(template).toContain(
      "if (typeof window.__batfishHmrHandler === 'function')"
    );
    expect(template).toContain('reloadForRoutes(data.routes);');
  });

  test('shows a dismissible overlay for uncaught runtime errors', () => {
    const template = readTemplate();
    expect(template).toContain(
      "var runtimeOverlayId = 'batfish-runtime-overlay'"
    );
    expect(template).toContain('function showRuntimeErrorOverlay()');
    expect(template).toContain('function pushRuntimeError(error)');
    expect(template).toContain('function installRuntimeErrorHandlers()');
    expect(template).toContain("window.addEventListener('error'");
    expect(template).toContain("window.addEventListener('unhandledrejection'");
    expect(template).toContain("'Unhandled promise rejection: '");
    expect(template).toContain('ResizeObserver loop');
    expect(template).toContain('batfish-dev-error-dismiss');
    expect(template).toContain(
      "overlay.setAttribute('aria-label', 'Runtime error')"
    );
    expect(template).toContain('function formatRuntimeErrorDetails(error)');
    expect(template).toContain('clearRuntimeErrorOverlay();');
    expect(template).toContain('.batfish-dev-error-shell');
  });

  test('lets compile error file paths open in the local editor', () => {
    const template = readTemplate();
    expect(template).toContain('var openEditorUrl = ');
    expect(template).toContain("file.className = 'batfish-dev-error-file'");
    expect(template).toContain("file.title = 'Open in editor'");
    expect(template).toContain('function openErrorInEditor(error)');
    expect(template).toContain('function inferEditorLocation(error)');
    expect(template).toContain("method: 'POST'");
    expect(template).toContain("'Content-Type': 'application/json'");
    expect(template).toContain('var frame = /(?:^|\\n)\\s*>\\s*(\\d+)\\s*\\|/');
    expect(template).toContain('var unicodeFrame = /╭─\\[(\\d+):(\\d+)\\]/');
  });

  test('shows a reconnecting notice after the dev server disconnects', () => {
    const template = readTemplate();
    expect(template).toContain('function showDisconnectNotice()');
    expect(template).toContain('function clearDisconnectNotice()');
    expect(template).toContain('notice.id = disconnectNoticeId');
    expect(template).toContain("'Development server disconnected'");
    expect(template).toContain("source.addEventListener('open'");
    expect(template).toContain("source.addEventListener('error'");
    expect(template).toContain('showDisconnectNotice();');
    expect(template).toContain('disconnectNoticeDelay = 1500');
    expect(template).toContain('clearDisconnectNotice();');
  });

  test('live-refreshes DOM references to changed static assets', () => {
    const template = readTemplate();
    expect(template).toContain("source.addEventListener('asset'");
    expect(template).toContain('function refreshStaticAsset(assetPath)');
    expect(template).toContain('function stylesheetReferencesAsset');
    expect(template).toContain('refreshAssetSrcset');
    expect(template).toContain("data.action === 'change'");
    expect(template).toContain("'batfish-asset'");
    expect(template).toContain("element.tagName === 'SCRIPT'");
    expect(template).toContain('assetBasePath');
  });
});
