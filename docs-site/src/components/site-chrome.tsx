import React, { useEffect, useState } from 'react';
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
  siteAssetPath
} from '../site-meta';
import { DocsSearch } from './search-dialog';

type Theme = 'light' | 'dark';

function getPreferredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be unavailable in private browsing or embeds.
  }
  return window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function ThemeToggle(props: { locale: Locale }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  const strings = getSiteStrings(props.locale);

  useEffect(() => {
    const initialTheme = getPreferredTheme();
    document.documentElement.dataset.theme = initialTheme;
    // Sync React state with the theme that the inline head script applied
    // before hydration; server-rendered markup stays theme-neutral.
    // oxlint-disable-next-line react/set-state-in-effect
    setTheme(initialTheme);
  }, []);

  const handleToggle = () => {
    const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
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
  const icon = theme === 'dark' ? '\u2600' : '\u263E';

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={handleToggle}
      aria-label={actionLabel}
      title={actionLabel}
    >
      <span className="theme-toggle-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="theme-toggle-label">{label}</span>
    </button>
  );
}

function GitHubIcon() {
  return (
    <svg
      className="icon"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.49-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.34.67.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
      />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg
      className="icon"
      viewBox="0 0 16 16"
      width="15"
      height="15"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="8"
        cy="8"
        r="5.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2.6 8h10.8M8 2.2c1.8 1.8 2.7 3.7 2.7 5.8S9.8 12 8 13.8C6.2 12 5.3 10.1 5.3 8S6.2 4 8 2.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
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
