import fs from 'fs';
import os from 'os';
import path from 'path';
import inlineCss from '../../../packages/core/src/build/css/inline-css';
import { shouldUseInProcessInlineCss } from '../../../packages/core/src/build/css/inline-css-budget';
import constants from '../../../packages/core/src/shared/constants';

describe('inlineCss', () => {
  test('inlines CSS into a small number of pages in-process', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-inline-css-test-')
    );
    try {
      const cssPath = path.join(dir, 'style.css');
      const htmlPath = path.join(dir, 'index.html');
      fs.writeFileSync(
        cssPath,
        '.used { color: red; } .unused { color: blue; }'
      );
      fs.writeFileSync(
        htmlPath,
        `<div class="used"></div>${constants.INLINE_CSS_MARKER}`
      );
      const notifications: string[] = [];
      await inlineCss(dir, cssPath, {
        verbose: true,
        minified: true,
        onNotification: (message: string) => notifications.push(message)
      });
      const html = fs.readFileSync(htmlPath, 'utf8');
      expect(html).not.toContain(constants.INLINE_CSS_MARKER);
      expect(html).toContain('<style>');
      expect(html).toContain('color: red');
      expect(html).not.toContain('color: blue');
      expect(notifications).toContain(`Inline CSS for ${htmlPath}.`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('inlines CSS independently for multiple pages sharing one stylesheet', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-inline-css-multi-test-')
    );
    try {
      const cssPath = path.join(dir, 'style.css');
      const firstHtmlPath = path.join(dir, 'first.html');
      const secondHtmlPath = path.join(dir, 'second.html');
      fs.writeFileSync(
        cssPath,
        '.first { color: red; } .second { color: blue; }'
      );
      fs.writeFileSync(
        firstHtmlPath,
        `<div class="first"></div>${constants.INLINE_CSS_MARKER}`
      );
      fs.writeFileSync(
        secondHtmlPath,
        `<div class="second"></div>${constants.INLINE_CSS_MARKER}`
      );
      await inlineCss(dir, cssPath, {
        verbose: false,
        minified: true
      });
      const firstHtml = fs.readFileSync(firstHtmlPath, 'utf8');
      const secondHtml = fs.readFileSync(secondHtmlPath, 'utf8');
      expect(firstHtml).toContain('color: red');
      expect(firstHtml).not.toContain('color: blue');
      expect(secondHtml).toContain('color: blue');
      expect(secondHtml).not.toContain('color: red');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('chooses in-process handling from page count, CSS size, and CPU count', () => {
    expect(shouldUseInProcessInlineCss(100, 1000, 1)).toBe(true);
    expect(shouldUseInProcessInlineCss(29, 44 * 1024, 8)).toBe(true);
    expect(shouldUseInProcessInlineCss(2000, 44 * 1024, 8)).toBe(false);
    expect(shouldUseInProcessInlineCss(29, 300 * 1024, 8)).toBe(true);
    expect(shouldUseInProcessInlineCss(500, 100 * 1024, 8)).toBe(false);
  });

  test('only processes pages listed in onlyFiles', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-inline-css-only-test-')
    );
    try {
      const cssPath = path.join(dir, 'style.css');
      const firstHtmlPath = path.join(dir, 'first.html');
      const secondHtmlPath = path.join(dir, 'second.html');
      fs.writeFileSync(
        cssPath,
        '.first { color: red; } .second { color: blue; }'
      );
      fs.writeFileSync(
        firstHtmlPath,
        `<div class="first"></div>${constants.INLINE_CSS_MARKER}`
      );
      fs.writeFileSync(
        secondHtmlPath,
        `<div class="second"></div>${constants.INLINE_CSS_MARKER}`
      );
      await inlineCss(dir, cssPath, {
        verbose: false,
        minified: true,
        onlyFiles: [firstHtmlPath]
      });
      const firstHtml = fs.readFileSync(firstHtmlPath, 'utf8');
      const secondHtml = fs.readFileSync(secondHtmlPath, 'utf8');
      expect(firstHtml).not.toContain(constants.INLINE_CSS_MARKER);
      expect(firstHtml).toContain('color: red');
      expect(secondHtml).toContain(constants.INLINE_CSS_MARKER);
      expect(secondHtml).not.toContain('<style>');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('returns immediately when onlyFiles is empty', async () => {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-inline-css-empty-test-')
    );
    try {
      const htmlPath = path.join(dir, 'index.html');
      fs.writeFileSync(htmlPath, constants.INLINE_CSS_MARKER);
      await inlineCss(dir, path.join(dir, 'missing.css'), {
        verbose: false,
        minified: true,
        onlyFiles: []
      });
      expect(fs.readFileSync(htmlPath, 'utf8')).toBe(
        constants.INLINE_CSS_MARKER
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
