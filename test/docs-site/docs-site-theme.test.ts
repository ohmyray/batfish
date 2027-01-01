import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  themeColorFor
} from '../../docs-site/src/site-meta';

const docsSiteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../docs-site'
);

function readDocsSiteFile(relativePath: string): string {
  return fs.readFileSync(path.join(docsSiteRoot, relativePath), 'utf8');
}

describe('docs-site theme metadata', () => {
  test('maps light and dark themes to matching browser theme colors', () => {
    expect(themeColorFor('dark')).toBe(THEME_COLOR_DARK);
    expect(themeColorFor('light')).toBe(THEME_COLOR_LIGHT);
    expect(themeColorFor(null)).toBe(THEME_COLOR_LIGHT);

    const themeInit = readDocsSiteFile('src/theme-init.js');
    expect(themeInit).toContain(THEME_COLOR_DARK);
    expect(themeInit).toContain(THEME_COLOR_LIGHT);
  });

  test('keeps theme-color owned by the hydrated theme toggle', () => {
    const chrome = readDocsSiteFile('src/components/site-chrome.tsx');
    expect(chrome).toMatch(
      /<Helmet>[\s\S]*name="theme-color"[\s\S]*themeColorFor\(/
    );
    for (const file of [
      'src/components/home-page.tsx',
      'src/components/docs-layout.tsx'
    ]) {
      expect(readDocsSiteFile(file)).not.toContain('name="theme-color"');
    }
  });

  test('uses one scroll offset for Markdown anchors below the sticky header', () => {
    const styles = readDocsSiteFile('src/styles.css');
    expect(styles).toContain('scroll-padding-top');
    expect(styles).not.toContain('scroll-margin-top');
  });

  test('keeps icon-only header controls named and mobile docs toolbar in a landmark', () => {
    const chrome = readDocsSiteFile('src/components/site-chrome.tsx');
    expect(chrome).toMatch(
      /site-nav-link--external[\s\S]*?aria-label=\{strings\.nav\.github\}/
    );
    const layout = readDocsSiteFile('src/components/docs-layout.tsx');
    expect(layout).toMatch(
      /className="docs-mobile-bar"[\s\S]*?role="region"[\s\S]*?aria-label=\{title\}/
    );
    expect(readDocsSiteFile('src/styles.css')).toMatch(
      /\.markdown-content table:focus-visible/
    );
  });

  test('keeps search combobox ARIA state aligned with rendered results', () => {
    const searchDialog = readDocsSiteFile('src/components/search-dialog.tsx');
    expect(searchDialog).toContain('aria-expanded={results.length > 0}');
    expect(searchDialog).toContain(
      "results.length > 0 ? 'docs-search-results' : undefined"
    );
  });

  test('follows live system color-scheme changes without overriding manual choices', () => {
    const chrome = readDocsSiteFile('src/components/site-chrome.tsx');
    expect(chrome).toContain("matchMedia('(prefers-color-scheme: dark)')");
    expect(chrome).toContain("addEventListener('change'");
    expect(chrome).toContain('manualPreferenceRef');
  });

  test('makes the skip-link target programmatically focusable on every layout', () => {
    for (const file of [
      'src/components/docs-layout.tsx',
      'src/components/home-page.tsx',
      'src/components/not-found-page.tsx'
    ]) {
      expect(readDocsSiteFile(file)).toMatch(
        /<main[^>]*id="main-content"[^>]*tabIndex=\{-1\}/
      );
    }
  });
});
