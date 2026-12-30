import React from 'react';
import { Helmet } from 'react-helmet';
import { withLocation } from '@israyyo/batfish/modules/with-location';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { SITE_TAGLINE, SITE_TITLE } from '../site-config';

interface LocationLike {
  pathname: string;
  search?: string;
  hash?: string;
}

interface PageShellProps {
  location?: LocationLike;
  frontMatter?: Record<string, any>;
  children?: React.ReactNode;
}

const NAV_ITEMS = [
  { label: 'Overview', path: '/' },
  { label: 'Parser output', path: '/parser/' },
  { label: 'Generated API', path: '/api/notifications/' },
  { label: 'HTTP Client API', path: '/api/http-client/' },
  { label: 'SDK parser', path: '/http-sdk/' }
];

function isActive(pathname: string, itemPath: string): boolean {
  const target = prefixUrl(itemPath);
  if (itemPath === '/') {
    return pathname === target || pathname === prefixUrl('');
  }
  return pathname === target || pathname.startsWith(target);
}

export function PageShell({ location, frontMatter, children }: PageShellProps) {
  const pathname = location?.pathname || prefixUrl('/');
  const title = frontMatter?.title
    ? `${frontMatter.title} | ${SITE_TITLE}`
    : SITE_TITLE;
  const description = frontMatter?.description || SITE_TAGLINE;

  return (
    <div className="docs-shell">
      <Helmet>
        <html lang="en" />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={description} />
      </Helmet>
      <header className="docs-header">
        <a className="docs-brand" href={prefixUrl('/')}>
          <span className="docs-brand-mark" aria-hidden="true">
            {'/*'}
          </span>
          <span className="docs-brand-text">
            <strong>Batfish Docs API</strong>
            <span>JSDoc to Markdown example</span>
          </span>
        </a>
        <nav className="docs-nav" aria-label="Example navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              className={
                isActive(pathname, item.path) ? 'is-active' : undefined
              }
              href={prefixUrl(item.path)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="docs-main">{children}</main>
      <footer className="docs-footer">
        <span>Generated with Batfish Cordis plugins</span>
        <span className="docs-footer-dot">·</span>
        <code>@israyyo/batfish-plugin-docs-api</code>
      </footer>
    </div>
  );
}

export default withLocation(PageShell);
