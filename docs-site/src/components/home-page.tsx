import React from 'react';
import { Helmet } from 'react-helmet';
import type { BatfishLocation } from '@israyyo/batfish-types';
import {
  GITHUB_URL,
  NPM_URL,
  SITE_NAME,
  SITE_ORIGIN,
  siteAssetPath,
  siteAssetUrl
} from '../site-meta';
import {
  absoluteLocalizedUrl,
  getAlternateLocale,
  getLocaleFromPath,
  getLocaleMeta,
  getSiteStrings,
  localizePath,
  type HomeDocCardCopy,
  type HomeFeatureCopy
} from '../i18n';
import { SiteFooter, SiteHeader } from './site-chrome';
import { ArrowRightIcon, FeatureIcon, SearchIcon } from './icons';
import { openDocsSearch } from './search-dialog';

interface HomePageProps {
  location?: BatfishLocation;
}

const configSnippet = `import path from 'node:path';
import type { SiteConfigInput } from '@israyyo/batfish';

const src = path.join(import.meta.dirname, 'src');

export default function config(): SiteConfigInput {
  return {
    srcDir: path.join(src, 'pages'),
    styles: [path.join(src, 'styles.css')],
    markdown: {
      wrapper: path.join(src, 'markdown-wrapper.tsx')
    }
  };
}`;

function FeatureCard(props: { feature: HomeFeatureCopy }) {
  const feature = props.feature;
  return (
    <div className="feature-card">
      <div className="feature-glyph" aria-hidden="true">
        <FeatureIcon name={feature.icon} />
      </div>
      <h3>{feature.title}</h3>
      <p>{feature.description}</p>
    </div>
  );
}

export default function HomePage(props: HomePageProps) {
  const locale = getLocaleFromPath(props.location && props.location.pathname);
  const localeMeta = getLocaleMeta(locale);
  const alternateLocaleMeta = getLocaleMeta(getAlternateLocale(locale));
  const strings = getSiteStrings(locale);
  const home = strings.home;
  const documentTitle = home.documentTitle;
  const localize = (href: string) => localizePath(href, locale);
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

  return (
    <React.Fragment>
      <Helmet>
        <html lang={localeMeta.htmlLang} />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{documentTitle}</title>
        <meta name="description" content={home.metaDescription} />
        <meta property="og:title" content={documentTitle} />
        <meta property="og:description" content={home.ogDescription} />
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
        <meta name="twitter:description" content={home.metaDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <link rel="alternate" hrefLang="en" href={englishUrl} />
        <link rel="alternate" hrefLang="zh-CN" href={chineseUrl} />
        <link rel="alternate" hrefLang="x-default" href={englishUrl} />
        <meta name="theme-color" content="#3e6b9c" />
        <link
          rel="icon"
          type="image/png"
          href={siteAssetPath('batfish-logo.png')}
        />
      </Helmet>

      <a className="skip-link" href="#main-content">
        {strings.skipToContent}
      </a>

      <div className="site-shell home-shell">
        <SiteHeader location={props.location} />

        <main id="main-content">
          <section className="hero">
            <div className="hero-glow hero-glow--one" aria-hidden="true" />
            <div className="hero-glow hero-glow--two" aria-hidden="true" />
            <div className="container-wide hero-grid">
              <div className="hero-copy">
                <div className="eyebrow">
                  <span className="eyebrow-dot" aria-hidden="true" />
                  {home.eyebrow}
                </div>
                <h1>
                  {home.heroTitleLead}{' '}
                  <span className="text-gradient">
                    {home.heroTitleHighlight}
                  </span>
                </h1>
                <p className="hero-lead">{home.heroLead}</p>
                <div className="hero-actions">
                  <a
                    className="button button--primary"
                    href={localize('/overview/')}
                  >
                    {home.getStarted}
                    <ArrowRightIcon />
                  </a>
                  <a
                    className="button button--secondary"
                    href={localize('/api/types/')}
                  >
                    {home.exploreApi}
                  </a>
                </div>
                <button
                  type="button"
                  className="hero-search"
                  onClick={openDocsSearch}
                  aria-label={strings.search.openAria}
                  aria-haspopup="dialog"
                >
                  <SearchIcon />
                  <span className="hero-search-placeholder">
                    {home.searchPlaceholder}
                  </span>
                  <kbd>⌘K</kbd>
                </button>
                <div className="hero-install" aria-label={home.installAria}>
                  <span className="hero-install-prompt" aria-hidden="true">
                    $
                  </span>
                  <code>
                    npm install --save @israyyo/batfish react react-dom
                    react-helmet
                  </code>
                </div>
              </div>

              <div className="hero-visual">
                <div className="hero-fish" aria-hidden="true">
                  <img
                    src={siteAssetPath('batfish-logo.png')}
                    alt=""
                    width="180"
                    height="185"
                  />
                </div>
                <div className="code-window hero-code">
                  <div className="code-window-bar">
                    <span className="code-window-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                    <span className="code-window-title">batfish.config.ts</span>
                  </div>
                  <pre>
                    <code>{configSnippet}</code>
                  </pre>
                </div>
              </div>
            </div>
          </section>

          <section className="home-section home-features" id="features">
            <div className="container-wide">
              <div className="section-heading">
                <div className="eyebrow">{home.featuresEyebrow}</div>
                <h2>{home.featuresTitle}</h2>
                <p>{home.featuresLead}</p>
              </div>
              <div className="feature-grid">
                {home.features.map((feature) => (
                  <FeatureCard key={feature.title} feature={feature} />
                ))}
              </div>
            </div>
          </section>

          <section className="home-section home-docs">
            <div className="container-wide">
              <div className="section-heading">
                <div className="eyebrow">{home.docsEyebrow}</div>
                <h2>{home.docsTitle}</h2>
                <p>{home.docsLead}</p>
              </div>
              <div className="doc-card-grid">
                {home.docCards.map((card: HomeDocCardCopy) => (
                  <a
                    className="doc-card"
                    href={localize(card.href)}
                    key={card.href}
                  >
                    <div className="doc-card-eyebrow">{card.eyebrow}</div>
                    <h3>{card.title}</h3>
                    <p>{card.description}</p>
                    <span className="doc-card-arrow" aria-hidden="true">
                      {home.readMore}
                      <ArrowRightIcon size={14} />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </section>

          <section className="home-section">
            <div className="container-wide">
              <div className="home-cta">
                <div>
                  <div className="eyebrow">{home.ctaEyebrow}</div>
                  <h2>{home.ctaTitle}</h2>
                  <p>{home.ctaLead}</p>
                </div>
                <div className="home-cta-actions">
                  <a
                    className="button button--primary"
                    href={localize('/overview/')}
                  >
                    {home.readGuide}
                  </a>
                  <a
                    className="button button--secondary"
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {home.viewOnGithub}
                  </a>
                  <a
                    className="home-cta-npm"
                    href={NPM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {home.npmPackage}
                  </a>
                </div>
              </div>
            </div>
          </section>
        </main>

        <SiteFooter locale={locale} />
      </div>
    </React.Fragment>
  );
}
