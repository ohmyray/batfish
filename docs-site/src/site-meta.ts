export const SITE_NAME = 'Batfish';
export const SITE_ORIGIN = 'https://ohmyray.github.io';
export const SITE_BASE_PATH = '/batfish';
export const SITE_TAGLINE = 'The React-powered static-site generator';
export const SITE_DESCRIPTION =
  'Batfish is a React and Rspack static-site generator with TypeScript APIs, Markdown pages, and a Cordis plugin runtime.';
export const GITHUB_URL = 'https://github.com/ohmyray/batfish';
export const NPM_URL = 'https://www.npmjs.com/package/@israyyo/batfish';
export const THEME_STORAGE_KEY = 'batfish-docs-theme';
export const THEME_COLOR_LIGHT = '#3e6b9c';
export const THEME_COLOR_DARK = '#0b1220';

/** Browser UI color matching the active light or dark theme. */
export function themeColorFor(theme: 'light' | 'dark' | null): string {
  return theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
}

/** Prefix a public file path with the GitHub Pages project base path. */
export function siteAssetPath(pathname: string): string {
  const normalized = pathname.replace(/^\/+/, '');
  return `${SITE_BASE_PATH}/${normalized}`;
}

/** Build an absolute URL for a public asset under the site base path. */
export function siteAssetUrl(pathname: string): string {
  return `${SITE_ORIGIN}${siteAssetPath(pathname)}`;
}
