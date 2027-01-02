import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import type { BatfishLocation } from '@israyyo/batfish-types';
import {
  absoluteLocalizedUrl,
  getAlternateLocale,
  getLocaleFromPath,
  getLocaleMeta,
  getSiteStrings,
  localizePath
} from '../i18n';
import {
  getAdjacentNavItems,
  getCurrentNavItem,
  getNavigation,
  normalizePath
} from '../navigation';
import {
  GITHUB_URL,
  SITE_NAME,
  SITE_ORIGIN,
  siteAssetPath,
  siteAssetUrl
} from '../site-meta';
import { CloseIcon, MenuIcon } from './icons';
import { SiteFooter, SiteHeader } from './site-chrome';

export interface DocHeading {
  level: number;
  text: string;
  slug: string;
}

export interface DocsLayoutProps {
  location?: BatfishLocation;
  title?: string;
  description?: string;
  headings?: DocHeading[];
  children?: React.ReactNode;
}

function ArrowIcon(props: { direction: 'left' | 'right' }) {
  const path =
    props.direction === 'left'
      ? 'M10.5 3.5 6 8l4.5 4.5'
      : 'M5.5 3.5 10 8l-4.5 4.5';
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
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TableOfContents(props: {
  headings: DocHeading[];
  activeSlug?: string;
}) {
  if (props.headings.length === 0) return null;

  return (
    <ul className="toc-list">
      {props.headings.map((heading) => {
        const isActive = heading.slug === props.activeSlug;
        return (
          <li
            key={heading.slug}
            className={`toc-item toc-item--level-${heading.level}`}
          >
            <a
              className={`toc-link${isActive ? ' is-active' : ''}`}
              href={`#${heading.slug}`}
              aria-current={isActive ? 'location' : undefined}
            >
              {heading.text}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export default function DocsLayout(props: DocsLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState('');
  const articleRef = useRef<HTMLElement | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const sidebarCloseRef = useRef<HTMLButtonElement | null>(null);
  const menuToggleRef = useRef<HTMLButtonElement | null>(null);
  const previousPathRef = useRef<string | undefined>(undefined);
  const locale = getLocaleFromPath(props.location && props.location.pathname);
  const localeMeta = getLocaleMeta(locale);
  const alternateLocaleMeta = getLocaleMeta(getAlternateLocale(locale));
  const strings = getSiteStrings(locale);
  const docsStrings = strings.docs;
  const navigation = useMemo(() => getNavigation(locale), [locale]);
  const currentPath = normalizePath(props.location && props.location.pathname);
  const currentNavItem = getCurrentNavItem(currentPath);
  const adjacent = getAdjacentNavItems(currentPath);
  const title = props.title || currentNavItem?.title || SITE_NAME;
  const description = props.description || strings.siteDescription;
  const documentTitle = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`;
  const canonicalUrl = absoluteLocalizedUrl(
    SITE_ORIGIN,
    props.location && props.location.pathname,
    locale
  );
  const englishUrl = absoluteLocalizedUrl(
    SITE_ORIGIN,
    props.location && props.location.pathname,
    'en'
  );
  const chineseUrl = absoluteLocalizedUrl(
    SITE_ORIGIN,
    props.location && props.location.pathname,
    'zh'
  );
  const tocHeadings = useMemo(
    () =>
      (props.headings || []).filter(
        (heading) =>
          (heading.level === 2 || heading.level === 3) &&
          heading.text.trim().toLowerCase() !== 'table of contents' &&
          heading.text.trim() !== '目录'
      ),
    [props.headings]
  );

  useEffect(() => {
    // Close the mobile drawer whenever client-side navigation changes routes.
    // Fast Refresh re-runs effects after editing this component, so track the
    // previous path in a ref (which survives refresh) to keep the drawer open.
    if (previousPathRef.current === currentPath) return;
    previousPathRef.current = currentPath;
    // oxlint-disable-next-line react/set-state-in-effect
    setSidebarOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const sidebar = sidebarRef.current;
    const menuToggle = menuToggleRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      sidebarCloseRef.current?.focus({ preventScroll: true });
    }, 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSidebarOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !sidebar) return;
      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!sidebar.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (window.matchMedia('(max-width: 960px)').matches) {
        menuToggle?.focus({ preventScroll: true });
      }
    };
  }, [sidebarOpen]);

  useEffect(() => {
    if (tocHeadings.length === 0) return;
    let frame = 0;
    const updateActiveHeading = () => {
      frame = 0;
      const threshold = 150;
      let current = tocHeadings[0].slug;
      for (const heading of tocHeadings) {
        const element = document.getElementById(heading.slug);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= threshold) {
          current = heading.slug;
        } else {
          break;
        }
      }
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      if (nearBottom) {
        current = tocHeadings[tocHeadings.length - 1].slug;
      }
      setActiveSlug((previous) => (previous === current ? previous : current));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveHeading);
    };

    updateActiveHeading();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [currentPath, tocHeadings]);

  const copyLabel = docsStrings.copy;
  const copiedLabel = docsStrings.copied;
  const copyAria = docsStrings.copyAria;

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    const cleanups: Array<() => void> = [];

    article.querySelectorAll('pre').forEach((pre) => {
      if (pre.querySelector('.code-copy-button')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'code-copy-button';
      button.textContent = copyLabel;
      button.setAttribute('aria-label', copyAria);
      let resetTimer = 0;

      const handleCopy = async () => {
        const code = pre.querySelector('code');
        const text = code
          ? code.innerText || code.textContent || ''
          : pre.innerText || '';
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            copied = true;
          }
        } catch {
          copied = false;
        }
        if (!copied) {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.setAttribute('readonly', '');
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          try {
            document.execCommand('copy');
          } catch {
            // Ignore unsupported clipboard fallbacks.
          }
          textarea.remove();
        }
        button.textContent = copiedLabel;
        button.classList.add('is-copied');
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          button.textContent = copyLabel;
          button.classList.remove('is-copied');
        }, 1600);
      };

      button.addEventListener('click', handleCopy);
      pre.appendChild(button);
      cleanups.push(() => {
        window.clearTimeout(resetTimer);
        button.removeEventListener('click', handleCopy);
        button.remove();
      });
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [currentPath, copyLabel, copiedLabel, copyAria]);

  return (
    <React.Fragment>
      <Helmet>
        <html lang={localeMeta.htmlLang} />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{documentTitle}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={documentTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content={localeMeta.ogLocale} />
        <meta
          property="og:locale:alternate"
          content={alternateLocaleMeta.ogLocale}
        />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={siteAssetUrl('batfish-ultra.png')} />
        <meta property="og:image:alt" content={`${SITE_NAME} logo`} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={documentTitle} />
        <meta name="twitter:description" content={description} />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="en" href={englishUrl} />
        <link rel="alternate" hrefLang="zh-CN" href={chineseUrl} />
        <link rel="alternate" hrefLang="x-default" href={englishUrl} />
        <link
          rel="icon"
          type="image/png"
          href={siteAssetPath('batfish-logo.png')}
        />
      </Helmet>

      <a className="skip-link" href="#main-content">
        {strings.skipToContent}
      </a>

      <div className="site-shell">
        <SiteHeader location={props.location} />

        <div className="docs-layout container-wide">
          <button
            type="button"
            className={`sidebar-backdrop${sidebarOpen ? ' is-open' : ''}`}
            aria-label={docsStrings.closeNavigation}
            tabIndex={-1}
            onClick={() => setSidebarOpen(false)}
          />

          <aside
            ref={sidebarRef}
            id="docs-sidebar"
            className={`docs-sidebar${sidebarOpen ? ' is-open' : ''}`}
            aria-label={docsStrings.sidebarAria}
          >
            <div className="docs-sidebar-header">
              <span className="docs-sidebar-kicker">
                {docsStrings.documentation}
              </span>
              <button
                ref={sidebarCloseRef}
                type="button"
                className="sidebar-close"
                onClick={() => setSidebarOpen(false)}
                aria-label={docsStrings.closeNavigation}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <nav className="docs-sidebar-nav">
              {navigation.map((group) => (
                <div className="docs-nav-group" key={group.title}>
                  <div className="docs-nav-group-title">{group.title}</div>
                  <ul className="docs-nav-list">
                    {group.items.map((item) => {
                      const isActive = normalizePath(item.href) === currentPath;
                      return (
                        <li key={item.href}>
                          <a
                            className={`docs-nav-link${
                              isActive ? ' is-active' : ''
                            }`}
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                          >
                            {item.title}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <div className="docs-main-column">
            <div className="docs-mobile-bar" role="region" aria-label={title}>
              <button
                ref={menuToggleRef}
                type="button"
                className="menu-toggle"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-expanded={sidebarOpen}
                aria-controls="docs-sidebar"
              >
                <span className="menu-toggle-icon" aria-hidden="true">
                  {sidebarOpen ? <CloseIcon /> : <MenuIcon />}
                </span>
                <span>{docsStrings.mobileMenu}</span>
              </button>
              <span className="docs-mobile-title">{title}</span>
            </div>

            <main id="main-content" className="docs-main" tabIndex={-1}>
              <div className="docs-article-column">
                <nav
                  className="docs-breadcrumb"
                  aria-label={docsStrings.breadcrumbAria}
                >
                  <a href={localizePath('/', locale)}>
                    {docsStrings.breadcrumbHome}
                  </a>
                  <span aria-hidden="true">/</span>
                  <a href={localizePath('/overview/', locale)}>
                    {docsStrings.breadcrumbDocs}
                  </a>
                  {currentNavItem && currentNavItem.groupTitle ? (
                    <React.Fragment>
                      <span aria-hidden="true">/</span>
                      <span>{currentNavItem.groupTitle}</span>
                    </React.Fragment>
                  ) : null}
                </nav>

                {tocHeadings.length > 0 ? (
                  <details className="toc-mobile">
                    <summary>{docsStrings.onThisPage}</summary>
                    <TableOfContents
                      headings={tocHeadings}
                      activeSlug={activeSlug}
                    />
                  </details>
                ) : null}

                <article className="markdown-content" ref={articleRef}>
                  {props.children}
                </article>

                {currentNavItem ? (
                  <div className="docs-article-meta">
                    <span>{docsStrings.editPrompt}</span>
                    <a
                      className="docs-edit-link"
                      href={`${GITHUB_URL}/edit/main/${currentNavItem.sourcePath}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-batfish-no-hijack
                    >
                      {docsStrings.editLink}
                      <svg
                        className="icon"
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path
                          d="M6 3h7v7M13 3 5.5 10.5M11 9.5V12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </a>
                  </div>
                ) : null}

                {adjacent.previous || adjacent.next ? (
                  <nav
                    className="page-pagination"
                    aria-label={docsStrings.pageNavigationAria}
                  >
                    {adjacent.previous ? (
                      <a
                        className="page-pagination-link page-pagination-link--previous"
                        href={adjacent.previous.href}
                      >
                        <ArrowIcon direction="left" />
                        <span>
                          <span className="page-pagination-label">
                            {docsStrings.previous}
                          </span>
                          <span className="page-pagination-title">
                            {adjacent.previous.title}
                          </span>
                        </span>
                      </a>
                    ) : (
                      <span />
                    )}
                    {adjacent.next ? (
                      <a
                        className="page-pagination-link page-pagination-link--next"
                        href={adjacent.next.href}
                      >
                        <span>
                          <span className="page-pagination-label">
                            {docsStrings.next}
                          </span>
                          <span className="page-pagination-title">
                            {adjacent.next.title}
                          </span>
                        </span>
                        <ArrowIcon direction="right" />
                      </a>
                    ) : null}
                  </nav>
                ) : null}
              </div>

              {tocHeadings.length > 0 ? (
                <aside className="docs-toc" aria-label={docsStrings.onThisPage}>
                  <div className="docs-toc-title">{docsStrings.onThisPage}</div>
                  <TableOfContents
                    headings={tocHeadings}
                    activeSlug={activeSlug}
                  />
                </aside>
              ) : null}
            </main>
          </div>
        </div>

        <SiteFooter locale={locale} />
      </div>
    </React.Fragment>
  );
}
