import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import type { BatfishLocation } from '@israyyo/batfish-types';
import {
  getLocaleFromPath,
  getLocaleMeta,
  getSiteStrings,
  languageSwitchHref,
  localizePath,
  stripLocalePrefix,
  type Locale
} from '../i18n';
import { normalizePath } from '../navigation';
import {
  GITHUB_URL,
  NPM_URL,
  THEME_STORAGE_KEY,
  siteAssetPath,
  themeColorFor
} from '../site-meta';
import { GitHubIcon, GlobeIcon, MoonIcon, SunIcon } from './icons';
import { DocsSearch } from './search-dialog';

type Theme = 'light' | 'dark';

function getStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be unavailable in private browsing or embeds.
  }
  return null;
}

function getPreferredTheme(): Theme {
  return (
    getStoredTheme() ||
    (window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light')
  );
}

export function ThemeToggle(props: { locale: Locale }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  const manualPreferenceRef = useRef(false);
  const strings = getSiteStrings(props.locale);

  useEffect(() => {
    const initialTheme = getPreferredTheme();
    document.documentElement.dataset.theme = initialTheme;
    // Sync React state with the theme that the inline head script applied
    // before hydration; server-rendered markup stays theme-neutral.
    // oxlint-disable-next-line react/set-state-in-effect
    setTheme(initialTheme);

    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (manualPreferenceRef.current || getStoredTheme()) return;
      const nextTheme = event.matches ? 'dark' : 'light';
      document.documentElement.dataset.theme = nextTheme;
      setTheme(nextTheme);
    };
    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () =>
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, []);

  const handleToggle = () => {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
    manualPreferenceRef.current = true;
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage failures; the theme still applies for this page view.
    }
  };

  const label =
    theme === 'dark'
      ? strings.theme.light
      : theme === 'light'
      ? strings.theme.dark
      : strings.theme.theme;
  const actionLabel =
    theme === 'dark'
      ? strings.theme.switchToLight
      : theme === 'light'
      ? strings.theme.switchToDark
      : strings.theme.switchToTheme;
  return (
    <>
      <Helmet>
        <meta name="theme-color" content={themeColorFor(theme)} />
      </Helmet>
      <button
        type="button"
        className="theme-toggle"
        onClick={handleToggle}
        aria-label={actionLabel}
        title={actionLabel}
      >
        <span className="theme-toggle-icon" aria-hidden="true">
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </span>
        <span className="theme-toggle-label">{label}</span>
      </button>
    </>
  );
}

function LanguageSwitcher(props: {
  location?: BatfishLocation;
  locale: Locale;
}) {
  const targetLocale: Locale = props.locale === 'zh' ? 'en' : 'zh';
  const strings = getSiteStrings(props.locale);
  const targetMeta = getLocaleMeta(targetLocale);
  const baseHref = languageSwitchHref(
    { pathname: props.location && props.location.pathname },
    targetLocale
  );
  // Query strings and hashes are not available during static rendering.
  // Render the path-only href first so hydration matches, then append the
  // live query/hash once mounted.
  const [suffix, setSuffix] = useState('');
  const locationPathname = props.location && props.location.pathname;
  const locationSearch = props.location && props.location.search;
  const locationHash = props.location && props.location.hash;
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setSuffix(`${window.location.search || ''}${window.location.hash || ''}`);
  }, [locationPathname, locationSearch, locationHash]);
  const href = `${baseHref}${suffix}`;

  return (
    <a
      className="language-switch"
      href={href}
      hrefLang={targetMeta.htmlLang}
      lang={targetMeta.htmlLang}
      aria-label={strings.language.switchAria}
      title={strings.language.switchAria}
    >
      <GlobeIcon />
      <span className="language-switch-label">
        {strings.language.switchLabel}
      </span>
    </a>
  );
}

export function SiteHeader(props: { location?: BatfishLocation }) {
  const locale = getLocaleFromPath(props.location && props.location.pathname);
  const strings = getSiteStrings(locale);
  const homeHref = localizePath('/', locale);
  const overviewHref = localizePath('/overview/', locale);
  const apiHref = localizePath('/api/types/', locale);
  const packagesHref = localizePath('/packages/core/', locale);
  const currentPath = normalizePath(
    stripLocalePrefix(props.location?.pathname)
  );
  const isDocsActive =
    currentPath !== '/' &&
    currentPath !== '/api/types/' &&
    !currentPath.startsWith('/packages/');

  return (
    <header className="site-header">
      <div className="site-header-inner container-wide">
        <a
          className="site-brand"
          href={homeHref}
          aria-label={strings.brandHomeAria}
        >
          <img
            className="site-brand-mark"
            src={siteAssetPath('batfish-logo.png')}
            alt=""
            width="34"
            height="34"
          />
          <span className="site-brand-name">Batfish</span>
        </a>

        <nav className="site-nav" aria-label={strings.primaryNavAria}>
          <a
            className={`site-nav-link${isDocsActive ? ' is-active' : ''}`}
            href={overviewHref}
            aria-current={isDocsActive ? 'page' : undefined}
          >
            {strings.nav.docs}
          </a>
          <a
            className={`site-nav-link${
              currentPath === '/api/types/' ? ' is-active' : ''
            }`}
            href={apiHref}
            aria-current={currentPath === '/api/types/' ? 'page' : undefined}
          >
            {strings.nav.api}
          </a>
          <a
            className={`site-nav-link${
              currentPath.startsWith('/packages/') ? ' is-active' : ''
            }`}
            href={packagesHref}
            aria-current={
              currentPath.startsWith('/packages/') ? 'page' : undefined
            }
          >
            {strings.nav.packages}
          </a>
          <a
            className="site-nav-link site-nav-link--external"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={strings.nav.github}
          >
            <GitHubIcon />
            <span>{strings.nav.github}</span>
          </a>
        </nav>

        <div className="site-header-actions">
          <DocsSearch locale={locale} />
          <LanguageSwitcher location={props.location} locale={locale} />
          <ThemeToggle locale={locale} />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter(props: { locale?: Locale }) {
  const locale = props.locale || 'en';
  const strings = getSiteStrings(locale);
  const homeHref = localizePath('/', locale);
  const footer = strings.footer;

  return (
    <footer className="site-footer">
      <div className="site-footer-inner container-wide">
        <div className="site-footer-brand">
          <a className="site-brand" href={homeHref}>
            <img
              className="site-brand-mark"
              src={siteAssetPath('batfish-logo.png')}
              alt=""
              width="32"
              height="32"
            />
            <span className="site-brand-name">Batfish</span>
          </a>
          <p>{footer.description}</p>
        </div>

        <div className="site-footer-links">
          <div className="site-footer-column">
            <div className="site-footer-heading">{footer.docs}</div>
            <a href={localizePath('/overview/', locale)}>{footer.overview}</a>
            <a href={localizePath('/configuration/', locale)}>
              {footer.configuration}
            </a>
            <a href={localizePath('/advanced-usage/', locale)}>
              {footer.advancedUsage}
            </a>
            <a href={localizePath('/cli/', locale)}>{footer.cli}</a>
          </div>
          <div className="site-footer-column">
            <div className="site-footer-heading">{footer.reference}</div>
            <a href={localizePath('/api/types/', locale)}>{footer.typesApi}</a>
            <a href={localizePath('/batfish-modules/', locale)}>
              {footer.modules}
            </a>
            <a href={localizePath('/node-api/', locale)}>{footer.nodeApi}</a>
            <a href={localizePath('/architecture/', locale)}>
              {footer.architecture}
            </a>
          </div>
          <div className="site-footer-column">
            <div className="site-footer-heading">{footer.community}</div>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
              {footer.githubRepo}
            </a>
            <a href={NPM_URL} target="_blank" rel="noopener noreferrer">
              {footer.npmPackage}
            </a>
            <a href={localizePath('/q-and-a/', locale)}>{footer.qa}</a>
          </div>
        </div>
      </div>
      <div className="site-footer-bottom container-wide">
        <span>{footer.builtWith}</span>
        <span>{footer.license}</span>
      </div>
    </footer>
  );
}
