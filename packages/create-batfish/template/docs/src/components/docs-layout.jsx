import React, { useEffect, useRef } from 'react';
import { Helmet } from 'react-helmet';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

// Keep double quotes so site titles containing apostrophes stay valid.
// prettier-ignore
const SITE_TITLE = "{{siteTitleJs}}";

const NAV_ITEMS = [
  { label: 'Introduction', href: '/' },
  { label: 'Getting started', href: '/guide/getting-started/' },
  { label: 'Writing Markdown', href: '/guide/markdown/' },
  { label: 'Configuration', href: '/guide/configuration/' },
  { label: 'CLI reference', href: '/reference/cli/' }
];

function normalizePath(pathname) {
  const path = (pathname || '/').split(/[?#]/)[0] || '/';
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path;
}

function revealActiveNavItem(nav) {
  if (!nav || nav.scrollWidth <= nav.clientWidth) return;
  const active = nav.querySelector('.docs-nav-link.is-active');
  if (!active) return;
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  if (activeRect.left < navRect.left || activeRect.right > navRect.right) {
    nav.scrollLeft +=
      activeRect.left - navRect.left - (navRect.width - activeRect.width) / 2;
  }
}

export default function DocsLayout(props) {
  const frontMatter = props.frontMatter || {};
  const headings = Array.isArray(frontMatter.headings)
    ? frontMatter.headings
    : [];
  const tocHeadings = headings.filter((heading) => heading.level === 2);
  const pageTitle = frontMatter.title || 'Documentation';
  const description = frontMatter.description || '';
  const currentPath = normalizePath(props.location && props.location.pathname);
  const pageLabel =
    pageTitle === 'Introduction' ? SITE_TITLE : `${pageTitle} · ${SITE_TITLE}`;
  const navListRef = useRef(null);

  useEffect(() => {
    revealActiveNavItem(navListRef.current);
  }, [currentPath]);

  return (
    <>
      <Helmet>
        <html lang="en" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{pageLabel}</title>
        <meta name="description" content={description} />
        <link
          rel="icon"
          type="image/svg+xml"
          href={prefixUrl('/favicon.svg')}
        />
      </Helmet>
      <div className="site-frame">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <header className="site-header">
          <div className="site-header-inner">
            <a className="site-brand" href={prefixUrl('/')}>
              <span className="site-brand-mark" aria-hidden="true" />
              <span>{SITE_TITLE}</span>
            </a>
            <nav className="site-top-nav" aria-label="Primary">
              <a href={prefixUrl('/guide/getting-started/')}>Guide</a>
              <a href={prefixUrl('/reference/cli/')}>CLI</a>
            </nav>
          </div>
        </header>

        <div className="docs-layout">
          <aside className="docs-sidebar" aria-label="Documentation">
            <p className="docs-sidebar-title">Documentation</p>
            <nav>
              <ul ref={navListRef} className="docs-nav">
                {NAV_ITEMS.map((item) => {
                  const href = prefixUrl(item.href);
                  const isActive = currentPath === normalizePath(href);
                  return (
                    <li key={item.href}>
                      <a
                        className={`docs-nav-link${
                          isActive ? ' is-active' : ''
                        }`}
                        href={href}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          <main id="main-content" className="docs-main" tabIndex={-1}>
            <article className="docs-article">
              <header className="docs-article-header">
                <p className="docs-eyebrow">Documentation</p>
                <h1>{pageTitle}</h1>
                {description ? (
                  <p className="docs-description">{description}</p>
                ) : null}
              </header>
              <div className="docs-prose">{props.children}</div>
            </article>

            {tocHeadings.length > 0 ? (
              <aside className="docs-toc" aria-label="On this page">
                <p className="docs-toc-title">On this page</p>
                <ul className="docs-toc-list">
                  {tocHeadings.map((heading, index) => (
                    <li key={`${heading.slug}-${index}`}>
                      <a href={`#${heading.slug}`}>{heading.text}</a>
                    </li>
                  ))}
                </ul>
              </aside>
            ) : null}
          </main>
        </div>
      </div>
    </>
  );
}
