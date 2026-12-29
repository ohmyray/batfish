import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet';
import { withLocation } from '@israyyo/batfish/modules/with-location';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import navigation from '@israyyo/batfish/data/navigation';
import { SITE_TAGLINE, SITE_TITLE } from '../site-config';

interface NavItem {
  title: string;
  path: string;
  description?: string;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

interface Heading {
  text: string;
  slug: string;
  level: number;
}

interface PageShellProps {
  location: { pathname: string; search?: string; hash?: string };
  frontMatter: Record<string, any>;
  children?: React.ReactNode;
}

function normalizePath(value: string): string {
  if (!value) return '/';
  const withoutQuery = value.split(/[?#]/)[0];
  return withoutQuery.length > 1
    ? withoutQuery.replace(/\/+$/, '')
    : withoutQuery;
}

function linkPath(path: string): string {
  return prefixUrl(path);
}

function isCurrent(pathname: string, itemPath: string): boolean {
  return normalizePath(pathname) === normalizePath(linkPath(itemPath));
}

function sectionPath(sectionId: string): string {
  if (sectionId === 'get-started') return '/overview/';
  if (sectionId === 'api') return '/api/map/';
  if (sectionId === 'examples') return '/example/';
  return '/guides/quickstart/';
}

function isSectionActive(pathname: string, sectionId: string): boolean {
  const path = normalizePath(
    pathname.startsWith(prefixUrl('/')) ? pathname : prefixUrl(pathname)
  );
  const relative = path.startsWith(normalizePath(prefixUrl('/')))
    ? path.slice(normalizePath(prefixUrl('/')).length) || '/'
    : path;
  if (sectionId === 'get-started') return relative === '/overview';
  if (sectionId === 'guides') return relative.startsWith('/guides/');
  if (sectionId === 'api') return relative.startsWith('/api/');
  if (sectionId === 'examples') return relative.startsWith('/example/');
  return false;
}

const sections: NavSection[] = (navigation as { sections: NavSection[] })
  .sections;

function SiteHeader({ pathname }: { pathname: string }) {
  const topLinks = [
    { id: 'get-started', label: 'Overview', sectionId: 'get-started' },
    { id: 'guides', label: 'Guides', sectionId: 'guides' },
    { id: 'api', label: 'API reference', sectionId: 'api' },
    { id: 'examples', label: 'Examples', sectionId: 'examples' }
  ].filter((link) => sections.some((section) => section.id === link.sectionId));

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="site-brand" href={prefixUrl('/overview/')}>
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-mark-dot" />
          </span>
          <span className="brand-text">
            Mapbox GL JS <span className="brand-badge">Docs</span>
          </span>
        </a>
        <nav className="top-nav" aria-label="Primary navigation">
          {topLinks.map((link) => (
            <a
              key={link.id}
              href={prefixUrl(sectionPath(link.sectionId))}
              className={
                isSectionActive(pathname, link.sectionId)
                  ? 'top-nav-link is-active'
                  : 'top-nav-link'
              }
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="header-meta">
          <span className="version-pill">v1.13.2</span>
          <span className="header-tag">Batfish example</span>
        </div>
      </div>
    </header>
  );
}

function SidebarContent({ pathname }: { pathname: string }) {
  return (
    <nav className="sidebar-nav" aria-label="Documentation navigation">
      {sections.map((section) => (
        <div className="sidebar-section" key={section.id}>
          <h2 className="sidebar-heading">{section.title}</h2>
          <ul className="sidebar-list">
            {section.items.map((item) => {
              const active = isCurrent(pathname, item.path);
              return (
                <li key={item.path}>
                  <a
                    href={linkPath(item.path)}
                    className={
                      active ? 'sidebar-link is-active' : 'sidebar-link'
                    }
                    aria-current={active ? 'page' : undefined}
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
  );
}

function TableOfContents({ headings }: { headings: Heading[] }) {
  const visible = useMemo(
    () =>
      headings.filter((heading) => heading.level === 2 || heading.level === 3),
    [headings]
  );
  const [activeSlug, setActiveSlug] = useState(visible[0]?.slug || '');

  useEffect(() => {
    if (
      visible.length === 0 ||
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }
    const elements = visible
      .map((heading) => document.getElementById(heading.slug))
      .filter((element): element is HTMLElement => Boolean(element));
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visibleEntries.length > 0) {
          setActiveSlug(visibleEntries[0].target.id);
        }
      },
      { rootMargin: '-88px 0px -70% 0px', threshold: 1 }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [visible]);

  if (visible.length === 0) return null;

  return (
    <aside className="docs-toc" aria-label="On this page">
      <div className="toc-label">On this page</div>
      <ul className="toc-list">
        {visible.map((heading) => (
          <li
            key={heading.slug}
            className={
              heading.level === 3 ? 'toc-item toc-item--nested' : 'toc-item'
            }
          >
            <a
              href={`#${heading.slug}`}
              className={
                activeSlug === heading.slug ? 'toc-link is-active' : 'toc-link'
              }
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function PageShell(props: PageShellProps) {
  const { location, frontMatter, children } = props;
  const pathname = location?.pathname || '/';
  const layout = frontMatter.layout || 'doc';
  const isExample = layout === 'example';
  const isWide = layout === 'wide' || isExample;
  const headings: Heading[] = frontMatter.headings || [];
  const pageTitle = frontMatter.title
    ? `${frontMatter.title} | ${SITE_TITLE}`
    : SITE_TITLE;
  const description = frontMatter.description || SITE_TAGLINE;
  const canonicalPath = pathname.startsWith(prefixUrl('/'))
    ? pathname
    : prefixUrl(pathname);

  return (
    <div className={isWide ? 'site-shell site-shell--wide' : 'site-shell'}>
      <Helmet>
        <html lang="en" />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{pageTitle}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalPath} />
      </Helmet>
      <SiteHeader pathname={pathname} />
      <div className="site-body">
        <aside className="site-sidebar">
          <SidebarContent pathname={pathname} />
          <div className="sidebar-note">
            <strong>Built with Batfish</strong>
            <span>
              Data selectors, custom loaders, wrappers and Markdown rehype
              plugins in one example.
            </span>
          </div>
        </aside>
        <div className="site-main">
          <main className="page-content">
            <details className="mobile-nav">
              <summary>Documentation menu</summary>
              <SidebarContent pathname={pathname} />
            </details>
            {children}
          </main>
          {!isWide && headings.length > 0 && (
            <TableOfContents key={pathname} headings={headings} />
          )}
        </div>
      </div>
      <footer className="site-footer">
        <span>Mapbox GL JS Docs example</span>
        <span className="footer-dot">·</span>
        <span>Static site generated by Batfish</span>
      </footer>
    </div>
  );
}

export default withLocation(PageShell);
